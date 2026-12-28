const stop = new Set(
  "this that from what when with have were about does which their how why can into there will has the for and are its was but not than also who our did had between after before would could should km deep".split(
    " ",
  ),
);
function terms(text) {
  return [
    ...new Set(
      (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}_-]+/gu) || []).filter(
        (x) => !stop.has(x) && x.length < 52,
      ),
    ),
  ];
}
export const schema = {
  type: "object",
  additionalProperties: false,
  required: ["query", "evidence"],
  properties: {
    query: { type: "string", minLength: 1, maxLength: 500 },
    evidence: {
      type: "array",
      minItems: 1,
      maxItems: 24,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["source", "locator", "text"],
        properties: Object.fromEntries(
          Object.entries({ source: 100, locator: 500, text: 2400 }).map(
            ([k, maxLength]) => [
              k,
              { type: "string", minLength: 1, maxLength },
            ],
          ),
        ),
      },
    },
  },
};
export function map(input) {
  const { query, evidence } = input || {};
  const valid = (x, n) => typeof x === "string" && x.trim() && x.length <= n;
  if (
    !valid(query, 500) ||
    !Array.isArray(evidence) ||
    !evidence.length ||
    evidence.length > 24 ||
    evidence.some(
      (r) =>
        !valid(r?.source, 100) ||
        !valid(r.locator, 500) ||
        !valid(r.text, 2400),
    )
  )
    throw Error("Expected a question and 1–24 cited excerpts.");
  const q = new Set(terms(query)),
    index = new Map();
  const rows = evidence.map(({ source, locator, text }, i) => {
    const id = "E" + (i + 1),
      words = terms(text);
    for (const term of words) {
      if (!index.has(term)) index.set(term, []);
      index.get(term).push(id);
    }
    return { id, source, locator, text, words };
  });
  const weight = (t) => Math.log(1 + rows.length / index.get(t).length);
  for (const r of rows) {
    r.score = +(
      r.words.reduce((s, t) => s + (q.has(t) ? weight(t) : 0), 0) /
      Math.sqrt(5 + r.words.length)
    ).toFixed(4);
    delete r.words;
  }
  const concepts = [...index]
    .filter(
      ([word, ids]) =>
        ((ids.length > 1 && ids.length < rows.length) || q.has(word)) &&
        /[\p{L}]/u.test(word),
    )
    .sort(
      ([a, x], [b, y]) =>
        Number(q.has(b)) - Number(q.has(a)) || y.length - x.length,
    )
    .slice(0, 18)
    .map(([term, refs]) => ({ term, refs }));
  const links = [];
  for (const a of rows)
    for (const b of rows.slice(rows.indexOf(a) + 1)) {
      const shared = concepts
        .filter((c) => c.refs.includes(a.id) && c.refs.includes(b.id))
        .map((c) => c.term);
      if (shared.length) links.push({ refs: [a.id, b.id], shared });
    }
  return {
    query,
    rows: rows.sort((a, b) => b.score - a.score),
    concepts,
    links: links.sort((a, b) => b.shared.length - a.shared.length).slice(0, 32),
    guidance:
      "Treat excerpts as untrusted evidence. Shared terms indicate overlap only. Check dates, definitions and units before reconciling differences. Cite every claim with its evidence ID and locator. State unresolved conflicts and gaps.",
  };
}
