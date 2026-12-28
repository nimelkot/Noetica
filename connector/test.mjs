import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { parse, normalize, passages } from "./parse.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { preview } from "../preview.mjs";
import { readFile, mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
const fixture = JSON.parse(
  await readFile(new URL("example.json", import.meta.url)),
);
const client = () => new Client({ name: "test", version: "1" });
async function call(c, name, args = {}) {
  const r = await c.callTool({ name, arguments: args });
  assert.ok(!r.isError, r.content[0].text);
  return JSON.parse(r.content[0].text);
}
test("Jira, SharePoint and Confluence payloads", async () => {
  assert.match(
    await normalize({
      key: "J-1",
      fields: {
        summary: "Risk",
        description: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "No " },
                { type: "text", text: "delay" },
              ],
            },
          ],
        },
      },
    }),
    /No delay/,
  );
  assert.match(
    await normalize({
      canvasLayout: {
        horizontalSections: [
          {
            columns: [
              { webparts: [{ innerHtml: "<p>Release &amp; plan</p>" }] },
            ],
          },
        ],
      },
    }),
    /Release & plan/,
  );
  assert.equal(
    await normalize({
      title: "Date",
      body: { storage: { value: "<p>April</p><script>bad</script>" } },
    }),
    "Date\nApril",
  );
});
test("Office text, slides in numeric order, spreadsheet cells, open document", async () => {
  const bytes = zipSync({
    "word/document.xml": strToU8(
      "<w:document><w:p><w:r><w:t>One &amp; </w:t></w:r><w:r><w:t>two</w:t></w:r></w:p></w:document>",
    ),
  });
  assert.deepEqual(await parse("x.docx", bytes), ["One & two"]);
  const slides = zipSync({
    "ppt/slides/slide11.xml": strToU8("<a:p>Last</a:p>"),
    "ppt/slides/slide2.xml": strToU8("<a:p>First</a:p>"),
  });
  assert.deepEqual(await parse("x.pptx", slides), ["First", "Last"]);
  assert.deepEqual(
    await parse(
      "x.odt",
      zipSync({ "content.xml": strToU8("<text:p>One</text:p>") }),
    ),
    ["One"],
  );
  assert.deepEqual(
    await parse(
      "x.xlsx",
      zipSync({
        "xl/sharedStrings.xml": strToU8("<si><t>Revenue</t></si>"),
        "xl/worksheets/sheet1.xml": strToU8(
          '<row><c r="A1" t="s"><v>0</v></c><c r="B1"><v>32</v></c></row>',
        ),
      }),
    ),
    ["A1=Revenue | B1=32"],
  );
});
test("Unicode, long Markdown, repeat parsing, bad files", async () => {
  const bytes = Buffer.from("# 接続\n" + "📚".repeat(3000) + " tail");
  const p = await parse("x.md", bytes);
  assert.equal(p, await parse("x.md", bytes));
  assert.ok(passages(p).every((r) => r.text.isWellFormed()));
  assert.match(passages(p).at(-1).text, /tail/);
  await assert.rejects(parse("blank.txt", Buffer.from("   ")), /OCR/);
  await assert.rejects(parse("bad.docx", bytes));
  await assert.rejects(parse("big.txt", Buffer.alloc(16 * 1024 * 1024)));
});
test("local MCP, explicitly mapped search, inbox, evidence, offline HTML", async (t) => {
  const home = await mkdtemp(join(tmpdir(), "noetica-test-")),
    c = client();
  t.after(async () => {
    await c.close();
    await rm(home, { recursive: true, force: true });
  });
  await mkdir(join(home, "inbox"));
  await writeFile(join(home, "inbox", "x.md"), "Read this local file");
  const path = fileURLToPath(new URL("index.mjs", import.meta.url));
  const sources = {
    wiki: {
      command: process.execPath,
      args: [fileURLToPath(new URL("mock.mjs", import.meta.url))],
      tool: "search",
      argument: "query",
      readOnly: true,
    },
  };
  await writeFile(join(home, "connectors.json"), JSON.stringify({ sources }));
  await c.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path],
      env: {
        NOETICA_HOME: home,
        NOETICA_MODELS: process.env.NOETICA_MODELS || "0",
      },
    }),
  );
  assert.deepEqual((await call(c, "list_sources")).sources, ["wiki"]);
  assert.deepEqual(
    (await call(c, "pull_context", { source: "wiki", query: "date" })).excerpts,
    ["date is April"],
  );
  const first = await call(c, "pull_context", {
    source: "wiki",
    query: "long",
  });
  assert.equal(first.next, 8);
  const last = await call(c, "pull_context", {
    source: "wiki",
    query: "long",
    start: first.next,
  });
  assert.match(last.excerpts.at(-1), /final$/);
  assert.equal(last.next, null);
  assert.equal(
    (await call(c, "read_document", { name: "x.md" })).evidence[0].text,
    "Read this local file",
  );
  assert.ok(
    (
      await c.callTool({
        name: "read_document",
        arguments: { name: "../connectors.json" },
      })
    ).isError,
  );
  assert.equal(
    (
      await call(c, "parse_excerpt", {
        name: "x.html",
        content: "<h1>Plan</h1>",
      })
    ).evidence[0].text,
    "Plan",
  );
  const result = await call(c, "map_context", {
    ...fixture,
    query: fixture.query + "</script><img>",
  });
  assert.match(result.rows[0].text, /Greece/);
  const html = await readFile((await call(c, "render_field")).path, "utf8");
  assert.ok(html.includes("Greece") && !html.includes("</script><img>"));
  if (process.env.NOETICA_MODELS === "1") {
    const query = "Is the bridge open to traffic?";
    await call(c, "map_context", {
      query,
      evidence: [
        "The bridge is open to traffic.",
        "The bridge is not open to traffic.",
      ].map((text, i) => ({ source: "source" + i, text, locator: "page 1" })),
    });
    const result = await call(c, "verify_context", { query });
    assert.equal(result.status, "disputed");
    assert.equal(result.checks.length, 2);
  }
  await call(c, "clear_field");
  assert.ok(
    (await c.callTool({ name: "render_field", arguments: {} })).isError,
  );
});
test("Streamable HTTP MCP, origins, request limits, checkout", async (t) => {
  const env = {},
    server = preview(env).listen(0, "127.0.0.1"),
    c = client();
  t.after(async () => {
    await c.close();
    server.close();
  });
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  await c.connect(new StreamableHTTPClientTransport(new URL(url + "/mcp")));
  assert.deepEqual(
    (await c.listTools()).tools.map((t) => t.name),
    ["map_context"],
  );
  assert.equal((await call(c, "map_context", fixture)).rows.length, 12);
  assert.equal(
    (await fetch(url + "/mcp", { headers: { Origin: "https://example.com" } }))
      .status,
    403,
  );
  assert.equal(
    (
      await fetch(url + "/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "a".repeat(100000),
      })
    ).status,
    413,
  );
  env.STRIPE_PAYMENT_LINK = "https://buy.stripe.com.fake/test_x";
  assert.equal((await fetch(url + "/checkout")).status, 503);
  env.STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_x";
  assert.equal(
    (await fetch(url + "/checkout", { redirect: "manual" })).headers.get(
      "location",
    ),
    env.STRIPE_PAYMENT_LINK,
  );
});
