const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(":memory:");
const Field = require("./field");
const fs = require("node:fs");
const tests = {
  "JSON extraction":
    "SELECT json_extract('{\"n\":7}', '$.n') AS result",
  "full-text search": "CREATE VIRTUAL TABLE docs USING fts5(content)",
  "spatial indexing": "CREATE VIRTUAL TABLE boxes USING rtree(id,x1,x2)",
  soundex: "SELECT soundex('Noetica') AS result",
  "regular expressions": "SELECT 'abc' REGEXP 'a' AS result",
  median: "SELECT median(5) AS result",
};
const version = db.prepare("SELECT sqlite_version() AS v").get().v;
const recorded = new Date().toISOString();
const rows = Object.entries(tests).map(([object, sql], i) => {
  let sign = "+",
    output;
  try {
    output = db.prepare(sql).get()?.result ?? "created";
  } catch (e) {
    output = e.message;
    sign = /no such (function|module)/i.test(output) ? "-" : "0";
  }
  return Field.validate({
    id: "SQL" + (i + 1),
    subject: "SQLite " + version,
    predicate: "supports",
    object,
    source: "Node " + process.version,
    group: "runtime",
    quality: 1,
    recorded,
    from: recorded,
    to: null,
    sign,
    body: sql + " → " + output,
  });
});
fs.writeFileSync(
  "capture.js",
  "const capture = " + JSON.stringify(rows, null, 2) + "\n",
);
for (const row of rows)
  console.log(
    row.body,
    Field.search(rows, {
      query: row.object,
      known_at: recorded,
      valid_at: recorded,
    }).claims[0].status,
  );
