const $ = (s) => document.querySelector(s);
function choose(local) {
  $("#local").setAttribute("aria-pressed", local);
  $("#web").setAttribute("aria-pressed", !local);
  $("#guide").textContent = local
    ? "Download and unzip Noetica. With Node 24 installed, run npm ci inside the connector folder. Replace the example path in your agent’s MCP settings."
    : "Add this URL as a Streamable HTTP server in your MCP client.";
  $("pre code").textContent = local
    ? JSON.stringify(
        {
          mcpServers: {
            noetica: {
              command: "node",
              args: ["/absolute/path/to/Noetica/connector/index.mjs"],
            },
          },
        },
        null,
        2,
      )
    : location.origin + "/mcp";
  $("#hint").textContent = local
    ? "Restart the agent and ask it to list Noetica tools. Keep connection settings on this device."
    : (location.hostname === "127.0.0.1"
        ? "Local preview only. Use a client on this device. "
        : "") +
      "Free includes map_context. For compare_claims, add your Pro key as an Authorization Bearer token. Only share approved evidence.";
  $("#copy").textContent = local ? "Copy configuration" : "Copy endpoint";
}
choose(true);
$("#local").onclick = () => choose(true);
$("#web").onclick = () => choose(false);
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("pre code").textContent);
    $("#copy").textContent = "Copied ✓";
  } catch {
    $("#copy").textContent = "Select and copy manually";
  }
};
const items = [
  [
    "Original target",
    "The original target for the trail guide release was May 14. This was a planning date for both editions.",
    "Confluence · guide plan",
  ],
  [
    "Map review",
    "The map review moved to May 21. Approval depends on a corrected legend.",
    "Jira · MAP–42",
  ],
  [
    "Regional releases",
    "The current release date for West is May 21. The release date for East is May 28.",
    "Snowflake · release table",
  ],
  [
    "Cover proof",
    "The West edition cover proof shows the lake at sunset. The design team approved the artwork.",
    "SharePoint · cover proof",
  ],
  [
    "Editor’s email",
    "Please hold the map until the legend is corrected. A missing trail symbol could delay approval.",
    "Email · editor",
  ],
  [
    "East edition",
    "The East edition release is booked for May 28.",
    "Calendar · release",
  ],
  [
    "Team chat",
    "The map legend still needs a fix. One trail symbol is missing.",
    "Chat · design",
  ],
  [
    "Which date is right?",
    "The original target was May 14 [1]. The current release table lists May 21 for West and May 28 for East [3]. The calendar confirms the East date [6]. The map review is also May 21 [2]. It doesn’t confirm approval.",
  ],
];
let current = 0;
function source(n, label) {
  const b = document.createElement("button");
  b.textContent = label || "[" + (n + 1) + "] " + items[n][2];
  b.onclick = () => inspect(n);
  return b;
}
function inspect(i) {
  current = i;
  $("#topic").textContent = items[i][0];
  $("#detail").textContent = items[i][1];
  $("#refs").replaceChildren();
  if (i === 7) for (const n of [0, 1, 2, 5]) $("#refs").append(source(n));
  else $("#refs").textContent = "[" + (i + 1) + "] " + items[i][2];
  $("#next").textContent = i === 7 ? "Read the plan" : "Compare dates";
  if (!$("dialog").open) $("dialog").showModal();
}
$(".close").onclick = () => $("dialog").close();
$("dialog").onclick = (e) => {
  const r = $("dialog").getBoundingClientRect();
  if (
    e.target === $("dialog") &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    $("dialog").close();
};
$("#next").onclick = () => inspect(current === 7 ? 0 : 7);
document
  .querySelectorAll(".clip")
  .forEach((b) => (b.onclick = () => inspect(Number(b.dataset.item))));
const prompts = [...document.querySelectorAll(".questions button")];
const examples = [
  {
    read: "The release table gives an exact answer [3]. A schema lookup avoids distraction from the cover proof.",
    note: "West appears in the release table [3] and the cover proof [4]. Only the table gives the date.",
  },
  {
    read: "The expanded schema can now represent this dependency.",
    note: "The editor puts approval on hold [5]. Chat identifies a missing symbol [7], and the review ticket calls for a correction [2]. A delay is possible, not confirmed.",
  },
  {
    read: "The schema separates the two editions.",
    note: "The plan records a target [1], the ticket records a review [2], and the table lists two release dates [3]. Each date has a different scope.",
  },
];
let selected = 0,
  request = 0;
const evidence = items
  .slice(0, 7)
  .map(([source, text, locator]) => ({ source, text, locator }));
function schemaView() {
  const expanded = $("#extend").checked,
    blocker = selected === 1,
    mapMode = blocker && expanded;
  const columns = mapMode
    ? [
        ["Map review", "scheduled", "May 21", 1],
        ["Approval", "requires", "Legend fix", 4],
        ["Legend", "missing", "Symbol", 6],
      ]
    : [
        ["West", "release", "May 21", 2],
        ["East", "release", "May 28", 2],
      ];
  if (expanded && !blocker)
    columns.push(
      ["Plan", "target", "May 14", 0],
      ["Review", "scheduled", "May 21", 1],
    );
  const tree = $("#tree"),
    root = document.createElement("strong");
  root.textContent = mapMode ? "Map approval" : "Trail guide";
  tree.replaceChildren(root);
  const branches = document.createElement("div");
  branches.className = "branches";
  branches.style.setProperty("--count", columns.length);
  tree.append(branches);
  columns.forEach(([entity, relation, value, n], i) => {
    const branch = document.createElement("div");
    branch.className = "branch";
    if ((selected === 0 && i > 0) || (blocker && !expanded))
      branch.classList.add("muted");
    const title = document.createElement("b"),
      verb = document.createElement("span");
    title.textContent = entity;
    verb.textContent = relation;
    const target = source(n, value + " [" + (n + 1) + "]");
    target.title = items[n][2];
    branch.append(title, verb, target);
    branches.append(branch);
  });
  $("#coverage").textContent =
    blocker && !expanded
      ? "Missing relation · review blocker"
      : selected === 0
        ? "Direct match · West release"
        : mapMode
          ? "Review dependencies · 3 records"
          : expanded
            ? "4 date relationships"
            : "2 release relationships";
  $("#formal").textContent =
    blocker && !expanded
      ? "The schema tracks releases by edition. Add the missing relations to see what could hold up approval."
      : examples[selected].read +
        (selected === 2
          ? expanded
            ? " Planning and review dates are also modeled."
            : " Target and review dates are outside this schema."
          : "");
}

function plot(rows) {
  const area = $("#field");
  area.replaceChildren();
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 420 218");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const pos = [
    [210, 109],
    [86, 62],
    [334, 62],
    [334, 156],
    [86, 156],
    [210, 29],
    [210, 189],
  ];
  rows.forEach((r, i) => {
    const [x, y] = pos[i],
      n = Number(r.id.slice(1)) - 1;
    const b = source(
      n,
      "[" +
        (n + 1) +
        "] " +
        ["Plan", "Review", "Releases", "Cover", "Email", "Calendar", "Chat"][n],
    );
    b.style.left = x / 4.2 + "%";
    b.style.top = y / 2.18 + "%";
    b.className = i === 0 ? "focus" : r.score ? "related" : "other";
    b.title = items[n][1];
    area.append(b);
    if (i && r.score) {
      const edge = document.createElementNS(svg.namespaceURI, "path");
      edge.setAttribute("d", "M210 109 Q" + x + " 110 " + x + " " + y);
      edge.setAttribute("fill", "none");
      edge.setAttribute("stroke", "#7250b4");
      edge.setAttribute("stroke-width", 1 + (2 * r.score) / rows[0].score);
      svg.append(edge);
    }
  });
  area.prepend(svg);
}
async function compareViews(i) {
  selected = i;
  const turn = ++request;
  prompts.forEach((b, n) => b.setAttribute("aria-pressed", i === n));
  schemaView();
  $("#ranking").textContent = "Mapping sample passages…";
  $("#finding").replaceChildren();
  $("#field").replaceChildren();
  try {
    const query =
      prompts[i].textContent +
      (i === 2 ? " release dates review target May" : "");
    const res = await fetch("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: turn,
        method: "tools/call",
        params: { name: "map_context", arguments: { query, evidence } },
      }),
    });
    const { rows } = JSON.parse((await res.json()).result.content[0].text);
    if (turn !== request) return;
    plot(rows);
    $("#ranking").textContent =
      "Top match · " +
      rows[0].source +
      "   /   " +
      rows.filter((r) => r.score).length +
      " of 7 share query terms";
    const note = $("#finding");
    for (const part of examples[i].note.split(/(\[\d\])/))
      note.append(
        part.startsWith("[") ? source(Number(part[1]) - 1, part) : part,
      );
  } catch {
    if (turn === request)
      $("#ranking").textContent =
        "Mapping unavailable. Select a question to retry.";
  }
}
prompts.forEach((b, i) => (b.onclick = () => compareViews(i)));
$("#extend").onchange = schemaView;
compareViews(0);

const hex = (b) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
const pay = $("#pay"),
  statusText = $("#status");
const token = () => localStorage.getItem("noetica-sandbox");
pay.onclick = async () => {
  if (pay.dataset.active) {
    await runDemo();
    return;
  }
  try {
    if (!token())
      localStorage.setItem(
        "noetica-sandbox",
        "noe_test_" + hex(crypto.getRandomValues(new Uint8Array(32))),
      );
    const ref = hex(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token())),
    );
    location.assign("/checkout?ref=" + ref);
  } catch {
    statusText.textContent = "Enable browser storage to retain the test key.";
  }
};
async function runDemo() {
  const claims = ["May 14", "May 21"].map((value, i) => ({
    topic: "Launch",
    scope: "West guide",
    value,
    source: i ? "Warehouse" : "Original plan",
    locator: i ? "US row" : "§2",
  }));
  const r = await fetch("/mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "compare_claims", arguments: { claims } },
    }),
  });
  const data = await r.json();
  if (!data.result) return refresh();
  const group = JSON.parse(data.result.content[0].text)[0];
  statusText.textContent =
    "Pro sample · " +
    group.topic +
    " / " +
    group.scope +
    " — " +
    group.variants
      .map(
        (v) =>
          v.value +
          " [" +
          v.citations[0].source +
          ", " +
          v.citations[0].locator +
          "]",
      )
      .join(" vs. ");
}
let retries = 0;
async function refresh() {
  try {
    const { ready } = await (await fetch("/billing")).json();
    if (!ready) {
      pay.textContent = "Sandbox offline";
      return;
    }
    const active =
      token() &&
      (
        await (
          await fetch("/access", {
            headers: { Authorization: "Bearer " + token() },
          })
        ).json()
      ).pro;
    $("#check").hidden = !token();
    $("#key").hidden = !active;
    pay.disabled = false;
    pay.dataset.active = active ? "yes" : "";
    pay.textContent = active ? "Test Pro comparison" : "Try sandbox";
    statusText.textContent = active
      ? "Pro active. Add the key to your MCP client as a Bearer token. Keep a private copy before clearing browser storage."
      : token()
        ? "No active subscription found for this browser."
        : "Your access key stays in this browser.";
    if (
      token() &&
      !active &&
      location.search.includes("checkout=complete") &&
      retries++ < 10
    ) {
      statusText.textContent = "Checking Stripe confirmation…";
      pay.disabled = true;
      setTimeout(refresh, 2000);
    }
  } catch {
    pay.textContent = "Unavailable";
    statusText.textContent = "Unable to check access. Reload to try again.";
  }
}
$("#key").onclick = async () => {
  await navigator.clipboard.writeText(token());
  $("#key").textContent = "Private key copied";
};
$("#check").onclick = refresh;
refresh();

// Keep the thread endpoints inside the illustrated objects as the layout changes.
function connectCards() {
  const svg = $(".thread"),
    bounds = svg.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const at = (selector, x = 0.5, y = 0.5) => {
    const r = $(selector).getBoundingClientRect();
    return [
      ((r.left - bounds.left + x * r.width) * 1200) / bounds.width,
      ((r.top - bounds.top + y * r.height) * 660) / bounds.height,
    ];
  };
  const paths = [];
  const mobile = matchMedia("(max-width:700px)").matches;
  for (const side of [-1, 1]) {
    const left = side < 0;
    const [x, y] = at(".scout", left ? 0.28 : 0.68, 0.41);
    const [a, b] = at(left ? ".paper" : ".ticket");
    if (mobile) {
      const edge = left ? 24 : 1176;
      paths.push(
        "M" +
          [x, y] +
          " C" +
          [x + side * 180, y + 19, edge, y - 39, edge, y + 67] +
          " S" +
          [edge, b, a, b],
      );
      continue;
    }
    const [u, v] = at(left ? ".mail img" : ".calendar");
    const [p, q] = at(left ? ".photo" : ".chat");
    const [m, n] = at(left ? ".table" : ".note");
    const [cx, cy] = at(".scout", left ? 0.2 : 0.76, 0.69);
    const outer = left ? 12 : 1188;
    paths.push(
      "M" +
        [x, y] +
        " C" +
        [x + side * 110, y + 18, u - side * 58, v - 54, u, v] +
        " Q" +
        [(u + a) / 2, Math.min(v, b) - 94, a, b],
      "M" +
        [a, b] +
        " C" +
        [outer, b - 28, outer, q - 26, p, q] +
        " C" +
        [p - side * 170, q + 48, outer, n - 41, m, n],
      "M" +
        [p, q] +
        " C" +
        [p - side * 115, q + 76, cx + side * 128, cy - 68, cx, cy],
    );
  }
  svg.querySelector("path").setAttribute("d", paths.join(" "));
}
const threadObserver = new ResizeObserver(connectCards);
document
  .querySelectorAll(".hero,.intro,.scout,.clip")
  .forEach((el) => threadObserver.observe(el));
window.addEventListener("load", connectCards);
connectCards();
