"use strict";
const Field = (() => {
  const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
  const unit = (v) => {
    const n = Math.hypot(...v);
    return v.map((x) => x / (n || 1));
  };
  function encode(tokens) {
    const v = Array(384).fill(0);
    for (const word of tokens) {
      let h = 17;
      for (const c of word) h = (31 * h + c.codePointAt(0)) >>> 0;
      v[h % v.length]++;
    }
    return unit(v);
  }
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const order = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const top = (rows, key, n) =>
    [...rows].sort((a, b) => b[key] - a[key] || order(a, b)).slice(0, n);
  const check = (ok) => {
    if (!ok) throw Error("Invalid assertion, time, score or scope");
  };
  function time(s) {
    check(
      typeof s === "string" &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(s) &&
        Number.isFinite(Date.parse(s)) &&
        new Date(s).toISOString() ===
          s.replace(/(\d\d:\d\d:\d\d)Z$/, "$1.000Z"),
    );
    return Date.parse(s);
  }
  function score(x) {
    check(Number.isFinite(x) && x >= 0 && x <= 1);
    return x;
  }
  function validate(r) {
    for (const k of ["id", "subject", "predicate", "object", "group", "source"])
      check(
        typeof r[k] === "string" &&
          r[k].trim() === r[k] &&
          r[k].length > 0 &&
          r[k].length <= 250,
      );
    check(["+", "-", "0"].includes(r.sign));
    score(r.quality);
    time(r.recorded);
    check(
      (r.from === null ? -Infinity : time(r.from)) <
        (r.to === null ? Infinity : time(r.to)),
    );
    check(!r.unknown || (r.from === null && r.to === null));
    return r;
  }
  function visible(rows, c) {
    const t = time(c.valid_at),
      k = time(c.known_at);
    const known = rows.filter((r) => time(r.recorded) <= k);
    const retired = new Set(known.flatMap((r) => r.retract || []));
    return known
      .filter(
        (r) =>
          !retired.has(r.id) &&
          (!r.unknown || c.strict_time === false) &&
          (r.from === null || time(r.from) <= t) &&
          (r.to === null || t < time(r.to)),
      )
      .sort(order);
  }
  function aggregate(rows) {
    const winners = new Map();
    for (const r of [...rows].sort(order)) {
      const w = score(r.quality) * score(r.relevance) * score(r.strength);
      r.weight = r.sign === "0" || r.strength < 0.6 ? 0 : w;
      const key = r.sign + r.group;
      if (r.weight > (winners.get(key)?.weight || 0)) winners.set(key, r);
    }
    const best = [...winners.values()];
    const index = (sign) =>
      1 -
      best
        .filter((r) => r.sign === sign)
        .reduce((p, r) => p * (1 - r.weight), 1);
    const support = index("+"),
      contradiction = index("-");
    const status =
      Math.max(support, contradiction) < 0.55
        ? "insufficient"
        : Math.min(support, contradiction) >= 0.35
          ? "disputed"
          : support >= 0.55
            ? "supported"
            : "refuted";
    return {
      status,
      support,
      contradiction,
      counted: best.map((r) => r.id),
      rows,
    };
  }
  function search(records, c) {
    check(
      typeof c.query === "string" && c.query.trim() && c.query.length <= 500,
    );
    const allowed = visible(records, c);
    const terms = [...new Set(words(c.query))],
      q = encode(words(c.query + " " + (c.task || "")));
    const rows = allowed.map((r) => {
      const tokens = words([r.subject, r.predicate, r.object].join(" "));
      const v = encode(tokens);
      return { ...r, tokens, v, cos: dot(q, v) };
    });
    const avg =
      rows.reduce((s, r) => s + r.tokens.length, 0) / (rows.length || 1);
    const modes = [];
    for (const r of rows) {
      r.bm = 0;
      let mode,
        nearest = 0.75;
      for (const m of modes)
        if (m.subject === r.subject && dot(m.center, r.v) >= nearest) {
          mode = m;
          nearest = dot(m.center, r.v);
        }
      if (!mode) {
        mode = {
          subject: r.subject,
          id: r.id,
          sum: r.v.map(() => 0),
          members: [],
        };
        modes.push(mode);
      }
      mode.members.push(r);
      mode.sum = mode.sum.map((x, i) => x + r.v[i]);
      mode.center = unit(mode.sum);
      mode.cos = dot(mode.center, q);
    }
    for (const term of terms) {
      const df = rows.filter((r) => r.tokens.includes(term)).length;
      const idf = Math.log(1 + (rows.length - df + 0.5) / (df + 0.5));
      for (const r of rows) {
        const f = r.tokens.filter((t) => t === term).length;
        r.bm +=
          (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * r.tokens.length) / avg));
      }
    }
    const active = modes.filter(
      (m) => new Set(m.members.map((r) => r.group)).size >= 3,
    );
    const union = [
      ...new Set([
        ...top(rows, "bm", 100),
        ...top(rows, "cos", 100),
        ...top(active, "cos", 10).flatMap((m) => top(m.members, "cos", 10)),
      ]),
    ];
    const D = Math.max(0, ...union.map((r) => r.bm));
    for (const r of rows)
      r.relevance = (0.65 * (1 + r.cos)) / 2 + 0.35 * (D ? r.bm / D : 0);
    const hits = top(
      union.filter((r) => r.bm > 0),
      "relevance",
      40,
    );
    const key = (r) => JSON.stringify([r.subject, r.predicate, r.object]);
    const proposals = [...new Set(hits.map(key))];
    const claims = proposals.slice(0, 20).map((k) => {
      const same = rows.filter((r) => key(r) === k);
      const initial = hits.filter((r) => key(r) === k);
      const opposite = top(
        same.filter((r) => !initial.includes(r) && r.sign !== initial[0].sign),
        "relevance",
        10,
      );
      const spans = [...initial, ...opposite].map(({ tokens, v, ...r }) => ({
        ...r,
        strength: 1,
      }));
      const result = aggregate(spans);
      if (spans.length < same.length)
        Object.assign(result, { partial: true, status: "insufficient" });
      return { tuple: JSON.parse(k), ...result };
    });
    const rank = ["disputed", "supported", "refuted", "insufficient"];
    claims.sort(
      (a, b) =>
        rank.indexOf(a.status) - rank.indexOf(b.status) ||
        Math.max(b.support, b.contradiction) -
          Math.max(a.support, a.contradiction) ||
        order({ id: JSON.stringify(a.tuple) }, { id: JSON.stringify(b.tuple) }),
    );
    return {
      claims,
      context: c,
      eligible: rows.length,
      candidates: hits.map((r) => r.id),
      modes: modes.length,
      active: active.length,
      partial:
        proposals.length > 20 ||
        rows.filter((r) => r.bm > 0).length > 40 ||
        claims.some((r) => r.partial),
      answer:
        claims
          .map(
            (x) =>
              x.status +
              " · " +
              x.tuple.join(" ") +
              " [" +
              x.counted.join(", ") +
              "]",
          )
          .join("\n") || "Insufficient evidence",
    };
  }
  return { search, visible, aggregate, validate, time };
})();
if (typeof module !== "undefined") module.exports = Field;
