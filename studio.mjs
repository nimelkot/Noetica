import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setup } from "./setup.mjs";
import { load, read, index, modes, ask, models } from "./semantic.mjs";
import { reports, getReport } from "./reports.mjs";
import { writer, synthesize } from "./synthesis.mjs";
await setup();
const generate = await writer();
const cache = new Map();
const demo = process.argv.includes("--dart");

const ai = await load(),
  docs = new Map();
async function add(name, data) {
  if (data.length > 15 * 1024 * 1024) throw Error("15 MB maximum");
  const doc = await read(name, data);
  if (docs.has(doc.group)) return;
  if (
    doc.rows.length +
      [...docs.values()].reduce((n, d) => n + d.rows.length, 0) >
    2500
  )
    throw Error("2500 passages maximum");
  docs.set(doc.group, await index(ai, doc));
  console.log("Indexed", name, doc.rows.length);
}
if (demo)
  for (const meta of reports) {
    const doc = await index(ai, await getReport(meta));
    docs.set(doc.group, doc);
  }
for (const f of process.argv.slice(2).filter((x) => x !== "--dart"))
  await add(path.basename(f), fs.readFileSync(f));
const port = Number(process.env.PORT || 8793);
const host = "127.0.0.1:" + port,
  token = randomUUID();
const files = {
  "/": "index.html",
  "/theme.js": "site/theme.js",
  "/fonts.css": "site/fonts.css",
  "/theme.css": "site/theme.css",
  "/studio.js": "studio.js",
  "/studio.css": "studio.css",
  "/mark.svg": "mark.svg",
};
let busy = false;
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; font-src 'self' data:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== "http://" + host)
  )
    return send({}, 403);
  if (req.method === "GET" && Object.hasOwn(files, req.url)) {
    const f = files[req.url];
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
      }[path.extname(f)] + "; charset=utf-8",
    );
    return res.end(fs.readFileSync(f, "utf8").replace("__TOKEN__", token));
  }
  if (req.method !== "POST" || req.headers["x-noetica"] !== token)
    return send({}, 403);
  if (busy)
    return send({ error: "Workspace is processing another request" }, 409);
  busy = true;
  try {
    let n = 0,
      chunks = [];
    for await (const b of req) {
      n += b.length;
      if (n > 15 * 1024 * 1024) throw Error("15 MB maximum");
      chunks.push(b);
    }
    const data = Buffer.concat(chunks);
    if (req.url === "/upload") {
      await add(decodeURIComponent(req.headers["x-name"]), data);
      return send({ ok: true });
    }
    const { ids, question, id } = JSON.parse(data.toString());
    if (req.url === "/remove") {
      cache.clear();
      docs.delete(id);
    }
    const selected = [...docs.values()].filter(
      (d) => !ids || ids.includes(d.group),
    );
    const rows = selected.flatMap((d) => d.rows);
    if (req.url === "/synthesize") {
      const key = JSON.stringify([selected.map((d) => d.group), question]);
      if (!cache.has(key)) {
        const answer = await synthesize(ai, generate, rows, question);
        if (cache.size >= 10) cache.delete(cache.keys().next().value);
        cache.set(key, answer);
      }
      return send(cache.get(key));
    }
    if (req.url === "/ask") return send(await ask(ai, rows, question));
    if (req.url === "/library" || req.url === "/remove")
      return send({
        models: [...models, "Qwen2.5-1.5B-Instruct-Q4_K_M"],
        docs: [...docs.values()].map(({ rows, ...d }) => ({
          ...d,
          count: rows.length,
        })),
        rows: rows.map(({ v, ...r }) => r),
        modes: rows.length ? modes(rows) : [],
      });
    send({}, 404);
  } catch (e) {
    send({ error: e.message }, 422);
  } finally {
    busy = false;
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Noetica ready at http://" + host),
);
