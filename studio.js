const $ = (id) => document.getElementById(id);
const icons = {
  panel: "M3 4h18v16H3z M9 4v16",
  inspector: "M3 4h18v16H3z M15 4v16",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  fit: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  export: "M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
  arrow: "M12 20V4M5 11l7-7 7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  close: "M6 6l12 12M6 18 18 6",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2",
};
const icon = (k) =>
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  icons[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
let library = { rows: [], modes: [], docs: [] },
  selected = null,
  view,
  historyList = [],
  busy = false,
  focus = null;
const token = document.querySelector("meta[name=token]").content;
async function api(route, body = {}, file) {
  const res = await fetch("/" + route, {
    method: "POST",
    headers: {
      "x-noetica": token,
      ...(file ? { "x-name": encodeURIComponent(file.name) } : {}),
    },
    body: file || JSON.stringify(body),
  });
  const out = await res.json();
  if (!res.ok) throw Error(out.error || "Reload this workspace");
  return out;
}
async function work(msg, fn) {
  if (busy) return;
  busy = true;
  $("message").textContent = msg;
  $("submit").disabled = true;
  try {
    await fn();
    $("message").textContent = "";
  } catch (e) {
    $("message").textContent = e.message;
  } finally {
    busy = false;
    $("submit").disabled = false;
  }
}
const mobile = () => innerWidth <= 780;
$("library").hidden = innerWidth <= 1100;
$("inspector").hidden = mobile();
$("toggle").onclick = () => {
  $("library").hidden = !$("library").hidden;
  if (mobile()) $("inspector").hidden = true;
};
$("inspect").onclick = () => {
  $("inspector").hidden = !$("inspector").hidden;
  if (mobile()) $("library").hidden = true;
};
function show() {
  $("inspector").hidden = false;
  if (innerWidth <= 1100) $("library").hidden = true;
  $("inspector").scrollTop = 0;
}
const fmt = (n) => n.toFixed(3);
const short = (name) =>
  name
    .replace(/\.(pdf|txt|md)$/i, "")
    .split(" - ")
    .pop();
const modeName = (m) => m.label.replace(/\b\w/g, (c) => c.toUpperCase());
const colors = [
  "#78e7d3",
  "#ae95ff",
  "#77baff",
  "#f1bd76",
  "#ea94c5",
  "#91c9ff",
  "#a6e49a",
];
const byId = (id) => library.rows.find((r) => r.id === id);
function list(rows) {
  return rows
    .map(
      (r) =>
        '<button class="item" data-row="' +
        r.id +
        '"><span class="meta">' +
        (r.weight
          ? '<b class="' +
            (r.sign === "-" ? "neg" : "") +
            '">' +
            (r.sign === "+" ? "Supports" : "Contradicts") +
            " · </b>"
          : "") +
        esc(short(r.name)) +
        " / p. " +
        r.page +
        "</span>" +
        esc(r.text.slice(0, 195)) +
        (r.text.length > 195 ? "…" : "") +
        "</button>",
    )
    .join("");
}
function render() {
  $("back").hidden = true;
  $("title").textContent = view ? "Answer" : "Field overview";
  $("trace").disabled = !view;
  $("stats").textContent =
    library.rows.length +
    " passages  /  " +
    library.modes.length +
    " clusters" +
    (view?.selected ? "  /  peak relevance %" : "");
  $("empty").hidden = !!library.rows.length;
  $("content").innerHTML = view
    ? '<p class="question">' +
      esc(view.question) +
      '</p><div class="tag ' +
      view.status +
      '">' +
      view.status +
      '</div><div class="answer">' +
      esc(view.answer) +
      "</div>" +
      (view.claim
        ? '<div class="bars">Support <span class="right">' +
          fmt(view.support) +
          '</span><div class="track"><div style="width:' +
          100 * view.support +
          '%"></div></div>Contradiction <span class="right">' +
          fmt(view.contradiction) +
          '</span><div class="track"><div style="width:' +
          100 * view.contradiction +
          '%"></div></div></div><details><summary>Verification details</summary><p>' +
          esc(view.claim) +
          "</p>DeBERTa checked " +
          view.rows.length +
          " passages. " +
          view.counted.length +
          " contributed after source grouping. Scores are evidence indices.</details>"
        : "") +
      "<hr><h3>Retrieved passages · " +
      view.rows.length +
      "</h3>" +
      list(
        [...view.rows].sort(
          (a, b) =>
            Number(b.id === view.selected) - Number(a.id === view.selected),
        ),
      )
    : "<h2>" +
      (library.rows.length ? "Semantic clusters" : "No sources selected") +
      "</h2><p>Each dot is a passage. Select a cluster to read related passages or ask a question to highlight evidence.</p>" +
      library.modes
        .map(
          (m, i) =>
            '<button class="item" data-mode="' +
            i +
            '"><i style="background:' +
            colors[i] +
            '"></i> ' +
            esc(modeName(m)) +
            '<span class="right">' +
            m.points.length +
            "</span></button>",
        )
        .join("");
  $("history").innerHTML =
    historyList
      .map(
        (q, i) =>
          '<button data-history="' +
          i +
          '" class="' +
          (q === view?.question ? "active" : "") +
          '">' +
          icon("history") +
          esc(q) +
          "</button>",
      )
      .join("") || "<small>Questions appear here.</small>";
  draw();
}
function detail(id) {
  const r = view?.rows.find((x) => x.id === id) || byId(id);
  if (!r) return;
  focus = id;
  show();
  $("title").textContent = "Source passage";
  $("back").hidden = false;
  let text = esc(r.text);
  if (view?.selected === id && view.span)
    text = text.replace(esc(view.span), (s) => "<mark>" + s + "</mark>");
  $("content").innerHTML =
    "<h2>" +
    esc(short(r.name)) +
    '</h2><div class="meta">Page ' +
    r.page +
    " · Offset " +
    r.offset +
    "</div><blockquote>" +
    text +
    "</blockquote>" +
    (r.scores
      ? "<hr><h3>Independent verification</h3><p>" +
        esc(view.claim) +
        "</p>" +
        ["Contradiction", "Entailment", "Neutral"]
          .map(
            (s, i) =>
              "<p>" +
              s +
              '<span class="right">' +
              fmt(r.scores[i]) +
              "</span></p>",
          )
          .join("") +
        "<small>" +
        (view.counted.includes(id)
          ? "Counted"
          : !r.quality
            ? "Below relevance cutoff"
            : !r.weight
              ? "Neutral or uncertain"
              : "Same source capped") +
        " · Weight " +
        fmt(r.weight) +
        "</small>"
      : "<p>Unscored passage</p>") +
    "<hr><h3>Source file</h3><p>" +
    esc(r.name) +
    "</p><small>SHA-256</small><code>" +
    r.group +
    "</code>";
  draw();
}
function cluster(i) {
  const m = library.modes[i];
  show();
  $("back").hidden = false;
  $("title").textContent = "Cluster";
  $("content").innerHTML =
    "<h2>" +
    esc(modeName(m)) +
    "</h2><p>" +
    m.points.length +
    " passages, closest to the centroid first.</p>" +
    list([...m.points].sort((a, b) => b.fit - a.fit).map((p) => byId(p.id)));
}
$("back").onclick = () => {
  focus = null;
  render();
};
$("content").onclick = (e) => {
  const b = e.target.closest("button");
  if (b?.dataset.row) detail(b.dataset.row);
  else if (b?.dataset.mode) cluster(+b.dataset.mode);
};
$("history").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) query(historyList[b.dataset.history]);
};
function reset() {
  zoom = 1;
  dx = dy = 0;
  focus = null;
  draw();
}
async function refresh(ids) {
  library = await api("library", { ids });
  selected = ids || library.docs.map((d) => d.group);
  view = null;
  reset();
  $("docs").innerHTML = library.docs
    .map(
      (d, i) =>
        '<div class="doc"><label><input type="checkbox" data-index="' +
        i +
        '" ' +
        (selected.includes(d.group) ? "checked" : "") +
        "><span>" +
        esc(short(d.name)) +
        "<small>" +
        d.pages +
        " pp · " +
        d.count +
        ' passages</small></span></label><button aria-label="Remove document" data-remove="' +
        i +
        '">' +
        icon("close") +
        "</button></div>",
    )
    .join("");
  $("count").textContent = library.docs.length;
  render();
}
$("docs").onchange = (e) => {
  if (busy) {
    e.target.checked = !e.target.checked;
    return;
  }
  work("Rebuilding field…", () =>
    refresh(
      [...$("docs").querySelectorAll(":checked")].map(
        (el) => library.docs[el.dataset.index].group,
      ),
    ),
  );
};
$("docs").onclick = (e) => {
  const b = e.target.closest("button");
  if (b)
    work("Removing from session…", async () => {
      await api("remove", { id: library.docs[b.dataset.remove].group });
      historyList = [];
      await refresh();
    });
};
for (const id of ["import", "browse", "add"])
  $(id).onclick = () => $("files").click();
function upload(files) {
  work("Reading and embedding documents…", async () => {
    try {
      for (const file of files) await api("upload", {}, file);
    } finally {
      $("files").value = "";
      await refresh();
    }
  });
}
$("files").onchange = (e) => upload([...e.target.files]);
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  upload([...e.dataTransfer.files]);
};
async function query(q) {
  if (!q.trim() || !selected?.length) return;
  $("question").value = q;
  await work("Searching passages and verifying evidence…", async () => {
    $("hover").hidden = true;
    view = await api("ask", { question: q, ids: selected });
    historyList = [q, ...historyList.filter((t) => t !== q)].slice(0, 10);
    reset();
    show();
    render();
  });
}
$("ask").onsubmit = (e) => {
  e.preventDefault();
  query($("question").value);
};
$("trace").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          { models: library.models, documents: selected, ...view },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.download = "noetica-evidence.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
// Semantic proximity defines the radial coordinate. A stable ID supplies angular jitter.
const canvas = $("map"),
  ctx = canvas.getContext("2d");
let zoom = 1,
  dx = 0,
  dy = 0,
  targets = [],
  drag;
function draw() {
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    d = Math.min(2, devicePixelRatio);
  canvas.width = W * d;
  canvas.height = H * d;
  ctx.scale(d, d);
  targets = [];
  ctx.fillStyle = "#888fa422";
  for (let x = 12; x < W; x += 22)
    for (let y = 12; y < H; y += 22) ctx.fillRect(x, y, 1.3, 1.3);
  const cx = W / 2 + dx,
    cy = (H - 50) / 2 + dy;
  const w = Math.min(W * 0.88, (H - 160) * 1.28) * zoom,
    h = Math.min(H - 180, W * 0.94) * zoom;
  const groups = library.modes;
  const points = [];
  const locations = groups.map((g, i) => {
    const a = ((i - 1) * Math.PI * 2) / Math.max(groups.length - 1, 1) - 1.22;
    const x =
      cx +
      (groups.length === 2
        ? (i - 0.5) * w * 0.48
        : i
          ? w * 0.345 * Math.cos(a)
          : 0);
    const y = cy + (i && groups.length > 2 ? h * 0.345 * Math.sin(a) : 0);
    const activation = Math.max(
      ...g.points.map((p) => view?.activation?.[p.id] || 0),
    );
    const response = view?.selected ? 0.86 + 0.33 * activation : 1;
    const size =
      Math.min(w, h) *
      Math.min(
        0.36,
        0.127 + Math.sqrt(g.points.length / library.rows.length) * 0.13,
      ) *
      response;
    const color = colors[i],
      rot = a * 0.75;
    const project = (angle, r) => {
      const f =
        r *
        size *
        (1 +
          0.105 * Math.sin(3 * angle + i) +
          0.075 * Math.cos(5 * angle - i + r * 2));
      const u = Math.cos(angle) * f,
        v = Math.sin(angle) * f * 0.79;
      return [
        x + u * Math.cos(rot) - v * Math.sin(rot),
        y + v * Math.cos(rot) + u * Math.sin(rot),
      ];
    };
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 1.18);
    grad.addColorStop(0, color + (activation > 0.5 ? "68" : "35"));
    grad.addColorStop(1, color + "00");
    ctx.fillStyle = grad;
    ctx.fillRect(x - size * 1.2, y - size * 1.2, size * 2.4, size * 2.4);
    ctx.lineWidth = 0.75;
    for (let j = 1; j <= 19; j++) {
      ctx.strokeStyle = color + (j % 4 === 0 ? "52" : "21");
      ctx.beginPath();
      for (let t = 0; t <= 150; t++)
        ctx.lineTo(...project((t * Math.PI) / 75, j / 17));
      ctx.closePath();
      ctx.stroke();
    }
    const ordered = [...g.points].sort((a, b) => b.fit - a.fit);
    ordered.forEach((p, j) => {
      const angle = j * 2.39996 + parseInt(p.id.slice(0, 3), 16) * 0.003;
      const [px, py] = project(
        angle,
        Math.sqrt((j + 0.6) / ordered.length) * 0.96,
      );
      const r = view?.rows.find((t) => t.id === p.id);
      points.push({
        x: px,
        y: py,
        id: p.id,
        r,
        color,
        activation: view?.activation?.[p.id] || 0,
      });
    });
    return { x, y, size, color, i, g, activation };
  });
  const active = points.filter((p) => p.r);
  const anchor = active.find((p) => p.id === view?.selected);
  if (anchor)
    for (const p of active) {
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.quadraticCurveTo(
        (p.x + anchor.x) * 0.5,
        (p.y + anchor.y) * 0.5 - 30,
        p.x,
        p.y,
      );
      ctx.strokeStyle = p.r.weight ? "#90ebd1aa" : "#9ba9ce47";
      ctx.stroke();
    }
  for (const p of points.sort((a, b) => !!a.r - !!b.r)) {
    const chosen = p.id === focus || p === anchor;
    const color = p.r?.weight
      ? p.r.sign === "+"
        ? "#74ffcf"
        : "#ff9078"
      : p.r
        ? "#b6bcca"
        : p.color;
    ctx.globalAlpha =
      p.r || chosen ? 1 : view?.selected ? 0.33 + 0.65 * p.activation : 0.88;
    ctx.shadowColor = color;
    ctx.shadowBlur = chosen ? 18 : p.r ? 9 : 4;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, chosen ? 6 : p.r ? 4 : 2.1 + 2 * p.activation, 0, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    if (chosen || p.r?.weight) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, chosen ? 11 : 8, 0, 7);
      ctx.stroke();
    }
    targets.push(p);
  }
  ctx.font = '500 12px "Segoe UI", sans-serif';
  for (const { x, y, size, color, i, g, activation } of locations) {
    const text =
        modeName(g) +
        (view?.selected ? "  " + Math.round(activation * 100) + "%" : ""),
      width = ctx.measureText(text).width + 24;
    const left = Math.min(W - width - 5, Math.max(5, x - width / 2)),
      top = y + size * 0.88;
    ctx.fillStyle = "#0e111aec";
    ctx.strokeStyle = color + "55";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(left, top, width, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, left + 12, top + 16);
    targets.push({ x: left, y: top, width, i });
  }
}
function hit(e) {
  const x = e.offsetX,
    y = e.offsetY;
  return targets.findLast((p) =>
    p.width
      ? x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + 24
      : Math.hypot(x - p.x, y - p.y) < 6,
  );
}
canvas.onpointerdown = (e) => {
  drag = { x: e.clientX, y: e.clientY, dx, dy };
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  $("hover").hidden = true;
  if (drag) {
    dx = drag.dx + e.clientX - drag.x;
    dy = drag.dy + e.clientY - drag.y;
    draw();
    return;
  }
  const p = hit(e);
  canvas.style.cursor = p ? "pointer" : "grab";
  if (p?.id && !busy) {
    const el = $("hover"),
      r = byId(p.id);
    el.textContent =
      short(r.name) + " · p. " + r.page + " — " + r.text.slice(0, 165);
    el.hidden = false;
    el.style.left =
      Math.max(
        4,
        Math.min(e.offsetX + 14, canvas.clientWidth - el.offsetWidth - 6),
      ) + "px";
    el.style.top = Math.max(4, e.offsetY - el.offsetHeight - 12) + "px";
  }
};
canvas.onpointerleave = () => {
  $("hover").hidden = true;
};
canvas.onpointercancel = () => (drag = null);
canvas.onpointerup = (e) => {
  $("hover").hidden = true;
  const clicked =
    drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5;
  drag = null;
  if (clicked) {
    const p = hit(e);
    if (p?.id) detail(p.id);
    else if (p) cluster(p.i);
  }
};
function scale(n) {
  zoom = Math.min(5, Math.max(0.5, zoom * n));
  draw();
}
canvas.onwheel = (e) => {
  e.preventDefault();
  scale(e.deltaY > 0 ? 0.91 : 1.1);
};
$("zoomIn").onclick = () => scale(1.25);
$("zoomOut").onclick = () => scale(0.8);
$("fit").onclick = reset;
new ResizeObserver(draw).observe(canvas);
if (location.protocol === "file:") {
  $("message").textContent =
    "Start node studio.mjs and open http://127.0.0.1:8792 to run the models.";
} else work("Loading field…", () => refresh());
