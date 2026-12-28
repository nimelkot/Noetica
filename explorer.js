const $ = (id) => document.getElementById(id);
const escapeText = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const day = "2026-06-10T",
  valid = day + "14:00:00Z";
const stages = [day + "10:00:00Z", day + "16:00:00Z", "2026-06-12T09:00:00Z"];
const practice = [
  ["E01", "A", "Trainer log", "+", 0.9, "09"],
  ["E02", "A", "Digest", "+", 0.8, "10"],
  ["E03", "B", "Observer", "-", 0.9, "12"],
  ["E04", "C", "Contract", "0", 0.9, "13"],
  ["E06", "A", "Trainer correction", "-", 0.95, "08"],
].map(([id, group, source, sign, quality, h]) =>
  Field.validate({
    id,
    group,
    source,
    sign,
    quality,
    subject: "Avery Stone",
    predicate: id === "E04" ? "signed" : "participated in",
    object: id === "E04" ? "two-year agreement" : "full-contact practice",
    from: day + "00:00:00Z",
    to: "2026-06-11T00:00:00Z",
    recorded: (id === "E06" ? "2026-06-12T" : day) + h + ":00:00Z",
    retract: id === "E06" ? ["E01", "E02"] : [],
  }),
);
const custom = [],
  f = $("search").elements;
let rows, view;
const utc = (v) => new Date(v + "Z").toISOString();
const now = () => new Date().toISOString().slice(0, 19) + "Z";
function render() {
  try {
    view = Field.search(rows, {
      query: f.query.value,
      valid_at: utc(f.valid.value),
      known_at: utc(f.known.value),
    });
    $("stats").textContent =
      view.eligible +
      " visible observations  /  " +
      view.modes +
      " modes  /  " +
      view.claims.length +
      " claims" +
      (view.partial ? " / partial" : "");
    $("result").innerHTML =
      view.claims
        .map(
          (c, i) =>
            "<article><details " +
            (i ? "" : "open") +
            '><summary><b class="' +
            c.status +
            '">' +
            c.status +
            "</b><span>" +
            escapeText(c.tuple.join(" ")) +
            '</span></summary><div class="bars">' +
            [c.support, c.contradiction]
              .map(
                (v, j) =>
                  '<div class="' +
                  (j ? "neg" : "") +
                  '"><small>' +
                  (j ? "Contradiction" : "Support") +
                  " · " +
                  v.toFixed(4) +
                  '</small><i><em style="width:' +
                  100 * v +
                  '%"></em></i></div>',
              )
              .join("") +
            "</div>" +
            c.rows
              .map(
                (r) =>
                  "<hr><small>" +
                  escapeText(
                    [
                      r.id,
                      r.source,
                      "group " + r.group,
                      c.counted.includes(r.id)
                        ? "counted"
                        : r.sign === "0"
                          ? "neutral"
                          : "excluded",
                    ].join(" · "),
                  ) +
                  "</small><pre>" +
                  escapeText(r.body || [r.sign, ...c.tuple].join(" ")) +
                  "</pre><code>" +
                  escapeText(r.recorded) +
                  " · " +
                  r.sign +
                  " weight " +
                  r.weight.toFixed(4) +
                  (r.retract?.length
                    ? " · replaces " + escapeText(r.retract.join(", "))
                    : "") +
                  "</code>",
              )
              .join("") +
            "</details></article>",
        )
        .join("") ||
      "<article>Insufficient evidence. Try another term or change the times.</article>";
  } catch (e) {
    $("result").textContent = "Enter a query and two valid times.";
    view = null;
    $("stats").textContent = "";
  }
}
function stage(t) {
  f.known.value = t.slice(0, 19);
  render();
}
function select(id) {
  for (const button of document.querySelectorAll("nav button"))
    button.classList.toggle("on", button.id === id);
  const live = id === "runtime",
    demo = id === "practice";
  rows = live ? capture : demo ? practice : custom;
  $("editor").hidden = live || demo;
  $("editor").open = !live && !demo;
  $("heading").textContent = live
    ? "What does this SQLite build support?"
    : demo
      ? "Did Avery Stone practice?"
      : "Explore your own evidence";
  $("intro").textContent = live
    ? "Recorded SQL probes on " +
      capture[0].subject +
      " in " +
      capture[0].source +
      ". Search for a feature or expand any result."
    : demo
      ? "Fictional case · Change when the evidence was known while keeping the practice date fixed. Scores use local retrieval."
      : "Search for a subject or topic. Each result refers to the exact assertion shown.";
  $("presets").replaceChildren();
  if (demo)
    ["First log", "Conflict", "Correction"].forEach((name, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = name;
      b.onclick = () => stage(stages[i]);
      $("presets").append(b);
    });
  f.query.value = live
    ? "SQLite supports"
    : demo
      ? "Did Avery Stone participate in full-contact practice?"
      : custom.at(-1)?.subject || "Atlas";
  const t = live
    ? new Date(Date.parse(capture[0].recorded) + 1000).toISOString()
    : demo
      ? valid
      : now();
  f.valid.value = t.slice(0, 19);
  stage(demo ? stages[1] : t);
}
for (const b of document.querySelectorAll("nav button"))
  b.onclick = () => select(b.id);
$("search").onsubmit = (e) => {
  e.preventDefault();
  render();
};
f.valid.onchange = f.known.onchange = render;
$("add").onsubmit = (e) => {
  e.preventDefault();
  try {
    const a = e.target.elements,
      recorded = now();
    const retract = a.replace.value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (
      retract.some(
        (id) =>
          !custom.some((r) => r.id === id) ||
          custom.some((r) => r.retract.includes(id)),
      )
    )
      throw Error("Unknown or already replaced ID");
    const entries = a[0].value
      .trim()
      .split("\n")
      .map((body, i) => {
        const parts = body.split("|").map((x) => x.trim());
        if (parts.length !== 4) throw Error("Expected four fields per line");
        const [subject, predicate, object, sign] = parts;
        return Field.validate({
          subject,
          predicate,
          object,
          sign,
          body,
          id: "M" + (custom.length + i + 1),
          quality: +a.quality.value,
          source: a.source.value,
          group: a.group.value,
          recorded,
          retract,
          from: null,
          to: null,
        });
      });
    custom.push(...entries);
    a.replace.value = "";
    select("custom");
  } catch (err) {
    alert(err.message);
  }
};
$("download").onclick = () => {
  if (!view) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(view, null, 2)], { type: "application/json" }),
  );
  a.download = "noetica-trace.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
select("runtime");
