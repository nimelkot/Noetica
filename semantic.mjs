import { env, pipeline } from "@huggingface/transformers";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import Field from "./field.js";
env.allowRemoteModels = false;
env.localModelPath = fileURLToPath(new URL("./models/", import.meta.url));
const options = {
  dtype: "q8",
  session_options: { intraOpNumThreads: 3, interOpNumThreads: 1 },
};
export const models = [
  "all-MiniLM-L6-v2",
  "distilbert-base-cased-distilled-squad",
  "nli-deberta-v3-small",
  "ms-marco-MiniLM-L-6-v2",
];
export async function load() {
  const [embed, qa, nli, ranker] = await Promise.all(
    [
      "feature-extraction",
      "question-answering",
      "text-classification",
      "text-classification",
    ].map((task, i) => pipeline(task, "Xenova/" + models[i], options)),
  );
  async function vectors(texts) {
    return (await embed(texts, { pooling: "mean", normalize: true })).tolist();
  }
  async function verify(text, claim) {
    const input = nli.tokenizer(text, {
      text_pair: claim,
      truncation: true,
      max_length: 512,
    });
    const logits = (await nli.model(input)).logits.tolist()[0];
    const p = logits.map((x) => Math.exp(x - Math.max(...logits)));
    const scores = p.map((x) => x / p.reduce((a, b) => a + b));
    if (!scores.every(Number.isFinite)) throw Error("Invalid inference");
    const strength = Math.max(...scores);
    const sign =
      strength < 0.6 ? "0" : ["-", "+", "0"][scores.indexOf(strength)];
    return { sign, strength, scores };
  }
  async function rerank(question, rows) {
    for (const r of rows) {
      const input = ranker.tokenizer(question, {
        text_pair: r.text,
        truncation: true,
        max_length: 512,
      });
      r.cross = (await ranker.model(input)).logits.data[0];
      r.rank = r.relevance + 0.55 / (1 + Math.exp(-r.cross / 2));
    }
    return rows.sort((a, b) => b.rank - a.rank);
  }
  return { vectors, verify, qa, rerank };
}
export async function read(name, bytes) {
  const group = createHash("sha256").update(bytes).digest("hex");
  const pages = [];
  if (/\.pdf$/i.test(name)) {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await getDocument({
      data: Uint8Array.from(bytes),
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;
    try {
      if (doc.numPages > 100) throw Error("Limit is 100 pages");
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        pages.push(
          (await page.getTextContent()).items.map((x) => x.str).join(" "),
        );
      }
    } finally {
      await doc.destroy();
    }
  } else if (/\.(txt|md)$/i.test(name))
    pages.push(new TextDecoder("utf8", { fatal: true }).decode(bytes));
  else throw Error("Choose PDF, TXT or MD");
  const rows = [];
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i].replace(/\s+/g, " ").trim();
    for (const match of page.matchAll(/.+?(?:[.!?](?=\s+[A-Z0-9"“]|$)|$)/gu)) {
      let text = match[0].trim();
      if (
        text.length < 20 ||
        text.length > 650 ||
        text.split(/\s+/).length > 105 ||
        /[{}]|(?:\w+_){2}|https?:|(?:\d+\s+){5}/.test(text)
      )
        continue;
      const offset = page.indexOf(text, match.index);
      const id = group.slice(0, 12) + "-" + (i + 1) + "-" + offset;
      rows.push({ id, group, name, page: i + 1, offset, text });
    }
  }
  if (!rows.length || rows.length > 1200)
    throw Error(
      "Need 1–1200 readable passages. Try a shorter document or OCR first.",
    );
  return { name, group, pages: pages.length, rows };
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const words = (t) =>
  t
    .toLowerCase()
    .match(/[\p{L}\d-]{3,}/gu)
    ?.filter(
      (w) =>
        !"the and are from that what when how this for with which have has can does why its into about not should where who some only their each will than they may using was were through then such these must other between system handle also more used per all but one any"
          .split(" ")
          .includes(w),
    ) || [];
export async function index(ai, doc) {
  for (let i = 0; i < doc.rows.length; i += 12) {
    const slice = doc.rows.slice(i, i + 12);
    const vec = await ai.vectors(slice.map((r) => r.text));
    slice.forEach((r, j) => (r.v = vec[j]));
  }
  return doc;
}
// Spherical clusters are rebuilt over just the selected sources.
export function modes(rows) {
  const k = Math.min(7, Math.max(1, Math.round(Math.sqrt(rows.length / 3))));
  const centers = [rows[0].v];
  while (centers.length < k) {
    const dist = rows.map((r) => Math.max(...centers.map((v) => dot(v, r.v))));
    if (Math.min(...dist) > 0.995) break;
    centers.push(rows[dist.indexOf(Math.min(...dist))].v);
  }
  let groups;
  for (let round = 0; round < 7; round++) {
    groups = centers.map(() => []);
    for (const r of rows) {
      const sims = centers.map((v) => dot(v, r.v));
      groups[sims.indexOf(Math.max(...sims))].push(r);
    }
    groups.forEach((g, i) => {
      if (!g.length) return;
      const sum = centers[i].map((_, j) => g.reduce((a, r) => a + r.v[j], 0));
      const n = Math.hypot(...sum);
      centers[i] = sum.map((x) => x / n);
    });
  }
  const df = new Map();
  for (const r of rows)
    for (const w of new Set(words(r.text))) df.set(w, (df.get(w) || 0) + 1);
  const taken = new Set();
  return groups.flatMap((g, i) => {
    if (!g.length) return [];
    const counts = new Map();
    for (const r of g)
      for (const w of new Set(words(r.text)))
        counts.set(w, (counts.get(w) || 0) + 1);
    const score = (w) => counts.get(w) * Math.log(1 + rows.length / df.get(w));
    const ignored = new Set(
      "said also first more their that will from other than when over after before about have this which could would there were been what into during these some only both globally still team division".split(
        " ",
      ),
    );
    const phrases = new Map();
    for (const r of g) {
      const tokens = r.text.match(/[A-Za-z]{3,}/g) || [];
      const present = new Set();
      for (let j = 1; j < tokens.length; j++) {
        const a = tokens[j - 1].toLowerCase(),
          b = tokens[j].toLowerCase();
        if (
          !counts.has(a) ||
          !counts.has(b) ||
          ignored.has(a) ||
          ignored.has(b)
        )
          continue;
        const phrase = a + " " + b;
        if (!present.has(phrase))
          phrases.set(phrase, (phrases.get(phrase) || 0) + 1);
        present.add(phrase);
      }
    }
    const topPhrase = [...phrases.keys()]
      .filter((p) => !taken.has(p) && (phrases.get(p) > 1 || g.length <= 3))
      .sort((a, b) => phrases.get(b) - phrases.get(a))[0];
    if (topPhrase) taken.add(topPhrase);
    const label = [...counts.keys()]
      .filter((w) => !taken.has(w) && /^[a-z]{4,}$/.test(w))
      .sort((a, b) => score(b) - score(a))
      .slice(0, 2);
    label.forEach((w) => taken.add(w));
    return [
      {
        label: topPhrase || label.join(" · ") || "Group " + (i + 1),
        points: g.map((r) => ({ id: r.id, fit: dot(r.v, centers[i]) })),
      },
    ];
  });
}
function proposition(question, span) {
  const q = question.trim().replace(/[?.!]+$/, "");
  if (/^(is|are|was|were|can|do|does|did|should|must|has|have)\s/i.test(q)) {
    const m = q.match(
      /^(is|are|was|were|can|should|must|has|have|do|does|did) ((?:(?:the|a|an) )?[\w-]+) (.+)$/i,
    );
    if (m)
      return [m[2], /^do|^did/i.test(m[1]) ? "" : m[1].toLowerCase(), m[3]]
        .filter(Boolean)
        .join(" ");
  }
  if (/^(what|who|which) (is|are|was|were) /i.test(q))
    return q.replace(/^\w+ (\w+) (.+)$/, (_, v, s) => s + " " + v + " " + span);
  if (
    /^(what|who) /i.test(q) &&
    !/^what (do|did|does|can|should|must) /i.test(q)
  )
    return q.replace(/^\w+/, () => span);
  if (/^how many /i.test(q)) {
    const duration = q.match(
      /^how many (\w+) (?:does|do|did) (.+) (last|take|require|need)$/i,
    );
    if (duration)
      return (
        duration[2] +
        " " +
        duration[3] +
        "s " +
        span +
        (span.includes(duration[1]) ? "" : " " + duration[1])
      );
    return q.replace(/^how many/i, () => span);
  }
  if (
    !question.includes("?") &&
    !/^(how|why|where|when|what|which|who)\b/i.test(q)
  )
    return q;
  return q + "? " + span;
}
export async function ask(ai, rows, question) {
  if (!rows.length || !question.trim() || question.length > 300)
    throw Error("Select a document and enter a question under 300 characters");
  const topic = question
    .replace(
      /^how (?:do|does|did|should|can) (?:the |a )?(?:system|application|software|framework|it|we|you) (?:handle|treat|process|manage|deal with) /i,
      "",
    )
    .replace(/\?$/, "");
  const focused = topic.length > 3 && topic.length < question.length - 5;
  const [q, target] = await ai.vectors(
    focused ? [question, topic] : [question],
  );
  const terms = [...new Set(words(question))];
  const freq = new Map();
  for (const w of terms)
    freq.set(
      w,
      Math.log(
        1 +
          rows.length /
            (1 + rows.filter((r) => words(r.text).includes(w)).length),
      ),
    );
  const sum = (ws) => ws.reduce((n, w) => n + freq.get(w), 0);
  const ranked = rows
    .map(({ v, ...r }) => {
      const cos = focused
          ? 0.35 * dot(q, v) + 0.65 * dot(target, v)
          : dot(q, v),
        tokens = new Set(words(r.text));
      const overlap =
        sum(terms.filter((w) => tokens.has(w))) / (sum(terms) || 1);
      return {
        ...r,
        cos,
        overlap,
        relevance: Math.max(0, 0.62 * cos + 0.38 * overlap),
      };
    })
    .sort((a, b) => b.relevance - a.relevance || a.id.localeCompare(b.id));
  const activation = Object.fromEntries(ranked.map((r) => [r.id, r.relevance]));
  const candidates = (
    await ai.rerank(focused ? topic : question, ranked.slice(0, 32))
  ).slice(0, 10);
  const picks = [];
  for (const r of candidates
    .filter((x) => x.cos >= 0.27 && x.relevance >= 0.29 && x.cross >= -3)
    .slice(0, 5)) {
    const output = await ai.qa(question, r.text);
    const clean = (s) => s.toLowerCase().replace(/\s/g, "");
    const span = output.answer.trim();
    if (span && clean(r.text).includes(clean(span)) && span.length < 220) {
      picks.push({
        r,
        span,
        score: output.score,
        rank: r.rank + 0.09 * output.score,
      });
    }
  }
  const pick = picks.sort((a, b) => b.rank - a.rank)[0];
  if (
    !pick ||
    pick.r.relevance < 0.29 ||
    pick.r.cos < 0.27 ||
    pick.r.cross < -3
  )
    return {
      activation,
      question,
      status: "insufficient",
      rows: candidates,
      answer: "No close passage found.",
      support: 0,
      contradiction: 0,
      counted: [],
    };
  const pos = pick.r.text.toLowerCase().indexOf(pick.span.toLowerCase());
  const quantifier =
    pos > 0 &&
    /^how many/i.test(question) &&
    pick.r.text
      .slice(0, pos)
      .match(/(?:no more than|at most|at least|up to|more than|less than) $/i);
  if (quantifier) pick.span = quantifier[0] + pick.span;
  const claim = focused
    ? topic + " " + (/s$/i.test(topic) ? "are " : "is ") + pick.span
    : proposition(question, pick.span);
  const checks = [];
  for (const r of candidates) {
    const result = await ai.verify(r.text, claim);
    checks.push({
      ...r,
      ...result,
      quality:
        r.relevance < Math.max(0.3, pick.r.relevance * 0.65) ||
        r.cos < 0.27 ||
        r.cross < -3
          ? 0
          : 1,
      relevance: Math.min(1, (0.65 * (1 + r.cos)) / 2 + 0.35 * r.overlap),
    });
  }
  const result = Field.aggregate(checks);
  const boolean =
    /^(is|are|was|were|can|do|does|did|should|must|has|have)\s/i.test(
      question,
    ) || claim === question.replace(/[?.!]+$/, "");
  const answer = boolean
    ? {
        supported: "Yes",
        refuted: "No",
        disputed: "Sources disagree",
        insufficient: "Inconclusive",
      }[result.status]
    : result.status === "supported"
      ? pick.span
      : result.status === "disputed"
        ? "Sources disagree"
        : "Inconclusive";
  return {
    ...result,
    activation,
    answer,
    span: pick.span,
    claim,
    question,
    selected: pick.r.id,
    extraction: pick.score,
  };
}
