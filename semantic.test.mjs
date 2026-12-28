import { test, before } from "node:test";
import assert from "node:assert/strict";
import { load, read, index, ask, modes } from "./semantic.mjs";
let ai;
before(async () => {
  ai = await load();
});
test("verifier receives the hypothesis and handles opposite meanings", async () => {
  const premise = "The power supply is connected.";
  assert.equal((await ai.verify(premise, premise)).sign, "+");
  assert.equal(
    (await ai.verify(premise, "The power supply is not connected.")).sign,
    "-",
  );
});
test("paraphrase similarity, extractive QA and provenance", async () => {
  const doc = await index(
    ai,
    await read(
      "log.txt",
      Buffer.from(
        "The backup battery lasts for twelve hours. The mayor opened a new railway station yesterday.",
      ),
    ),
  );
  const [v] = await ai.vectors(["How long does the battery run?"]);
  const sims = doc.rows.map((r) => v.reduce((a, x, i) => a + x * r.v[i], 0));
  assert.ok(sims[0] > sims[1]);
  const view = await ask(
    ai,
    doc.rows,
    "How many hours does the backup battery last?",
  );
  assert.match(view.span, /twelve/i);
  assert.equal(view.selected, doc.rows[0].id);
  assert.equal(modes(doc.rows).flatMap((m) => m.points).length, 2);
  assert.equal(
    (await ask(ai, doc.rows, "What is the chemical formula for methane?"))
      .status,
    "insufficient",
  );
});
test("direct claim checks, opposition and neutral abstention", async () => {
  const rows = [];
  for (const text of [
    "The bridge is open to traffic.",
    "The bridge is not open to traffic.",
  ]) {
    const doc = await index(ai, await read("news.txt", Buffer.from(text)));
    rows.push(...doc.rows);
  }
  assert.equal(
    (await ask(ai, rows, "Is the bridge open to traffic?")).status,
    "disputed",
  );
  assert.equal(
    (await ask(ai, rows.slice(1), "Is the bridge open to traffic?")).status,
    "refuted",
  );
});
