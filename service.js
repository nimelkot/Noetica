"use strict";
const { DatabaseSync } = require("node:sqlite");
const { createHash, randomUUID } = require("node:crypto");
const { createServer } = require("node:http");
const Field = require("./field");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const fail = (status) => {
  throw Object.assign(Error(), { status });
};
function ledger(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, tenant TEXT, id TEXT, body TEXT, UNIQUE(tenant,id)); CREATE TABLE IF NOT EXISTS views(id TEXT PRIMARY KEY, scope TEXT, body TEXT, expires INTEGER)",
  );
  const events = (t) =>
    db
      .prepare("SELECT seq,body FROM events WHERE tenant=? ORDER BY seq")
      .all(t)
      .map((x) => ({ ...JSON.parse(x.body), seq: x.seq }));
  return function run(p, route, data = {}, idem) {
    const { tenant, role, user } = p;
    const all = events(tenant);
    const rows = all.filter((r) => r.acl.includes(role));
    const scope = hash(JSON.stringify([tenant, user, role]));
    const [kind, id] = route.split("/");
    if (kind === "sources" || kind === "corrections") {
      if (role !== "owner") fail(403);
      const {
        source,
        body,
        group,
        quality = 0.9,
        from = null,
        to = null,
        unknown = false,
        acl = ["owner"],
        reason,
      } = data;
      if (
        typeof body !== "string" ||
        !Array.isArray(acl) ||
        !acl.includes("owner") ||
        acl.some((a) => !["owner", "reader"].includes(a)) ||
        typeof unknown !== "boolean"
      )
        fail(422);
      const digest = hash(body),
        rev = hash(JSON.stringify([tenant, source, digest]));
      const request = hash(JSON.stringify([kind, data]));
      const prior = all.find((r) => r.id === rev || (idem && idem === r.idem));
      if (prior)
        return prior.request === request
          ? { id: prior.id, snapshot: prior.seq }
          : fail(409);
      const retract = kind === "corrections" ? data.retract : [];
      if (
        kind === "corrections" &&
        (!Array.isArray(retract) ||
          !retract.length ||
          typeof reason !== "string" ||
          !reason.trim())
      )
        fail(422);
      for (const target of retract) {
        const old = rows.find((r) => r.id === target);
        if (
          !old ||
          rows.some((r) => r.retract.includes(target)) ||
          old.acl.some((a) => !acl.includes(a))
        )
          fail(409);
      }
      const a = body.startsWith("{")
        ? JSON.parse(body)
        : body.split("|").map((x) => x.trim());
      const parts = Array.isArray(a)
        ? a
        : [a.subject, a.predicate, a.object, a.sign];
      if (parts.length !== 4) fail(422);
      const [subject, predicate, object, sign] = parts;
      const row = Field.validate({
        id: rev,
        subject,
        predicate,
        object,
        sign,
        source,
        body,
        group,
        quality,
        from,
        to,
        unknown,
        acl,
        recorded: new Date().toISOString(),
        actor: user,
        retract,
        reason,
        idem,
        request,
        digest,
        locator: [0, Buffer.byteLength(body)],
      });
      const result = db
        .prepare("INSERT INTO events(tenant,id,body) VALUES(?,?,?)")
        .run(tenant, rev, JSON.stringify(row));
      return { id: rev, snapshot: result.lastInsertRowid };
    }
    if (kind === "jobs" || kind === "evidence") {
      const row = rows.find((r) => r.id === id);
      if (!row) fail(404);
      const { acl, request, idem, actor, reason, retract, ...safe } = row;
      return kind === "jobs"
        ? { id, status: "indexed" }
        : { ...safe, retracted: rows.some((r) => r.retract.includes(id)) };
    }
    if (kind === "views") {
      const v = db
        .prepare("SELECT body FROM views WHERE id=? AND scope=? AND expires>?")
        .get(id, scope, Date.now());
      return v ? JSON.parse(v.body) : fail(404);
    }
    if (kind !== "query") fail(404);
    const snapshot = data.snapshot ?? (all.at(-1)?.seq || 0);
    const now = new Date().toISOString();
    const coverage =
      snapshot === (all.at(-1)?.seq || 0)
        ? now
        : all.find((r) => r.seq === snapshot)?.recorded;
    if (
      !coverage ||
      Field.time(data.known_at || coverage) > Field.time(coverage)
    )
      fail(409);
    const {
      query,
      task = "",
      known_at = coverage,
      valid_at = now,
      strict_time = true,
    } = data;
    if (
      typeof strict_time !== "boolean" ||
      typeof task !== "string" ||
      task.length > 250 ||
      data.budget !== undefined
    )
      fail(422);
    const eligible = rows
      .filter((r) => r.seq <= snapshot)
      .map(({ acl, request, idem, actor, reason, retract, ...r }) => ({
        ...r,
        retract: retract.filter((i) => rows.some((x) => x.id === i)),
      }));
    const view = {
      view_id: randomUUID(),
      snapshot,
      version: "hash384-bm25-exact-v1",
      ...Field.search(eligible, {
        query,
        task,
        known_at,
        valid_at,
        strict_time,
      }),
    };
    db.prepare("DELETE FROM views WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO views VALUES(?,?,?,?)").run(
      view.view_id,
      scope,
      JSON.stringify(view),
      Date.now() + 86400000,
    );
    return view;
  };
}
module.exports = ledger;
if (require.main === module) {
  const token = process.env.NOETICA_TOKEN || randomUUID();
  const run = ledger("noetica.db");
  createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      const role =
        req.headers.authorization === "Bearer " + token
          ? "owner"
          : process.env.NOETICA_READER &&
              req.headers.authorization ===
                "Bearer " + process.env.NOETICA_READER
            ? "reader"
            : null;
      if (!role) fail(401);
      const route = req.url.slice(4);
      if (
        !req.url.startsWith("/v1/") ||
        !(
          req.method === "POST"
            ? /^(query|sources|corrections)$/
            : req.method === "GET"
              ? /^(views|evidence|jobs)\/[\w-]+$/
              : /a^/
        ).test(route)
      )
        fail(404);
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 65536) fail(413);
      }
      const out = run(
        { tenant: "local", role, user: role },
        route,
        JSON.parse(raw || "{}"),
        req.headers["idempotency-key"],
      );
      res.end(JSON.stringify(out));
    } catch (e) {
      res.statusCode = e.status || 422;
      res.end(JSON.stringify({ error: res.statusCode }));
    }
  }).listen(8787, "127.0.0.1", () =>
    console.log(
      "http://127.0.0.1:8787/v1",
      process.env.NOETICA_TOKEN ? "" : "Temporary owner token " + token,
    ),
  );
}
