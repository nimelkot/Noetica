import test from "node:test";
import assert from "node:assert/strict";
import { synthesize, reconcile, checkLine } from "./synthesis.mjs";
import { load, index, read } from "./semantic.mjs";
const ai = await load();
async function documents(...texts) {
  const docs = [];
  for (const [i, text] of texts.entries())
    docs.push(
      ...(await index(ai, await read("report" + i + ".txt", Buffer.from(text))))
        .rows,
    );
  return docs;
}
test("Different values within uncertainty retain both citations", () => {
  const rows = [
    {
      id: "a",
      group: "one",
      date: "2022-04-01",
      text: "The Boston service cut journey duration by 10 minutes. Uncertainty was plus or minus 2 minutes.",
    },
    {
      id: "b",
      group: "two",
      date: "2022-08-01",
      text: "The Boston service took 11 minutes and 30 seconds less time.",
    },
  ];
  assert.equal(reconcile(rows).kind, "Compatible estimates");
  assert.deepEqual(reconcile(rows).refs, ["a", "b"]);
  assert.equal(reconcile(rows.reverse()).kind, "Compatible estimates");
  assert.equal(reconcile(rows.slice(1)), undefined);
});
test("No unverified quantities, fabricated references or unsupported claims", async () => {
  const rows = await documents(
    "The launch of the satellite took place on 15 March.",
    "The satellite will observe cloud cover over Europe.",
  );
  assert.equal(
    await checkLine(ai, rows[0], "The satellite launched on 16 March."),
    undefined,
  );
  const brief = await synthesize(
    ai,
    async () =>
      "[300] The satellite crashed in April.\n[1] The satellite launched on 19 March.",
    rows,
    "What do the sources say about the satellite and its launch?",
  );
  assert.doesNotMatch(brief.answer, /crashed|19 March/);
  assert.ok(brief.claims.length);
  for (const c of [...brief.claims, ...brief.issues])
    assert.ok(
      c.refs.length &&
        c.refs.every(
          (id) =>
            rows.some((r) => r.id === id) && brief.citationIds.includes(id),
        ),
    );
});
test("Contradictory reports are not settled by document order", async () => {
  const rows = await documents(
    "The railway bridge is open to traffic.",
    "The railway bridge is not open to traffic.",
  );
  for (const input of [rows, [...rows].reverse()]) {
    const v = await synthesize(
      ai,
      async () => "",
      input,
      "Is the railway bridge open to traffic?",
    );
    assert.equal(v.issues[0]?.kind, "Unresolved conflict");
    assert.equal(v.issues[0].refs.length, 2);
  }
});
test("Abstain when off topic", async () => {
  const rows = await documents(
    "A horse grazes in a meadow beside a mountain lake.",
  );
  const v = await synthesize(
    ai,
    async () => {
      throw Error();
    },
    rows,
    "Explain the capital structure of the semiconductor industry.",
  );
  assert.equal(v.claims.length, 0);
});
test("A broad overview samples separate sources and preserves their references", async () => {
  const rows = await documents(
    "Rising temperatures reduced the spring snowpack in the valley.",
    "The valley depends on melting snow to refill its reservoirs.",
  );
  const result = await synthesize(
    ai,
    async () => "",
    rows,
    "Summarize these documents.",
  );
  assert.equal(result.citationIds.length, 2);
  assert.ok(
    result.claims.every((c) =>
      c.refs.every((id) => result.citationIds.includes(id)),
    ),
  );
});
test("Equivalent claims share references across reports", async () => {
  const rows = await documents(
    "The railway bridge is open to traffic.",
    "The railway bridge is open to traffic. The town library closes on Sunday.",
  );
  const result = await synthesize(
    ai,
    async () => "",
    rows,
    "Is the railway bridge open to traffic?",
  );
  assert.equal(result.claims[0].refs.length, 2);
});
