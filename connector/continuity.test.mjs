import { test } from "node:test";
import assert from "node:assert/strict";
import { searchProvider } from "./integrations.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const client = () => new Client({ name: "test", version: "1" });
async function call(c, name, args = {}) {
  const r = await c.callTool({ name, arguments: args });
  assert.ok(!r.isError, r.content[0].text);
  return JSON.parse(r.content[0].text);
}

test("exact cross-client replay, pagination, deduplication and project boundaries", async (t) => {
  const home = await mkdtemp(join(tmpdir(), "continuity-"));
  const start = async (path) => {
    const c = client();
    await c.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [fileURLToPath(new URL("index.mjs", import.meta.url))],
        env: { NOETICA_HOME: path, NOETICA_MEMORY: "1" },
      }),
    );
    return c;
  };
  let c = await start(home);
  t.after(async () => {
    await c.close();
    await rm(home, { recursive: true, force: true });
  });
  const evidence = ["gmail", "notion"].map((source) => ({
    source,
    locator: source + "/4",
    text: "Aurora map review " + source,
  }));
  for (let i = 0; i < 2; i++)
    await call(c, "map_context", { query: "Aurora review", evidence });
  const turn = {
    role: "assistant",
    text: "  Line 1\r\n\u2603\ud83d\ude80  ",
    decision: "Hold Aurora",
    next: "Ask Iris",
    entities: ["Iris"],
  };
  for (let i = 0; i < 15; i++)
    await call(c, "save_turn", { ...turn, agent: "A" });
  await c.close();
  c = await start(home);
  const first = await call(c, "resume_context");
  await call(c, "save_turn", { ...turn, agent: "B" });
  const second = await call(c, "resume_context", {
    after: first.next,
    until: first.until,
  });
  assert.equal(second.next, null);
  const all = first.records.concat(second.records);
  assert.equal(all.length, 19);
  assert.deepEqual(
    all.filter((x) => x.kind === "evidence").map((x) => x.body),
    evidence,
  );
  assert.deepEqual(all.at(-1).body, turn);
  assert.equal(all.at(-1).agent, "A");
  assert.ok(
    (await call(c, "inspect_ontology", { term: "aurora" })).links.some(
      (l) => l.related === "iris" && l.occurrences === 16,
    ),
  );
  await c.close();
  const relations = [
    {
      subject: "Aurora",
      predicate: "reviewer",
      object: "Iris",
      source: "gmail",
      locator: "gmail/4",
    },
  ];
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL("capture.mjs", import.meta.url))],
    {
      input: JSON.stringify({ ...turn, agent: "hook", relations }),
      env: { ...process.env, NOETICA_HOME: home, NOETICA_MEMORY: "1" },
    },
  );
  c = await start(home);
  assert.equal(
    (await call(c, "inspect_ontology", { term: "iris" })).assertions[0]
      .predicate,
    "reviewer",
  );
  assert.equal(
    (
      await call(c, "resume_context", { query: "iris", after: first.until })
    ).records.at(-1).agent,
    "hook",
  );
  assert.equal(
    (await call(c, "resume_context", { query: "gmail" })).records.length,
    1,
  );
  await c.close();
  c = await start(join(home, "other"));
  assert.deepEqual((await call(c, "resume_context")).records, []);
});
test("local provider payloads keep citations and use only approved bearer credentials", async () => {
  const fixtures = {
    gmail: [
      { messages: [{ threadId: "th" }] },
      {
        id: "th",
        messages: [
          {
            id: "m",
            payload: {
              mimeType: "text/plain",
              body: { data: Buffer.from("Aurora").toString("base64url") },
            },
          },
        ],
      },
    ],
    outlook: [
      { value: [{ id: "m", subject: "Aurora", conversationId: "th" }] },
    ],
    slack: [
      {
        ok: true,
        messages: {
          matches: [
            { text: "Aurora", channel: { id: "c" }, ts: 1, permalink: "link" },
          ],
        },
      },
    ],
    notion: [
      { results: [{ id: "n", url: "link" }] },
      {
        results: [
          {
            id: "b",
            type: "paragraph",
            paragraph: { rich_text: [{ plain_text: "Aurora" }] },
          },
        ],
      },
    ],
    api: [{ text: "Aurora" }],
  };
  for (const key of ["teams", "sharepoint"])
    fixtures[key] = [
      {
        value: [
          {
            hitsContainers: [
              { hits: [{ hitId: "m", resource: {}, summary: "Aurora" }] },
            ],
          },
        ],
      },
    ];
  for (const [provider, responses] of Object.entries(fixtures)) {
    const [row] = await searchProvider(
      provider,
      { provider, url: "https://example.org/search", argument: "q" },
      "Aurora",
      "TEST",
      async (url, opts) => {
        assert.equal(opts.redirect, "error");
        assert.equal(opts.headers.Authorization, "Bearer TEST");
        assert.ok(!url.includes("TEST"));
        return Response.json(responses.shift());
      },
    );
    assert.ok(row.locator);
    assert.match(row.text, /Aurora/);
    assert.equal(responses.length, 0);
  }
});
