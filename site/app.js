let paths = {};
const $ = (s) => document.querySelector(s);
function choose(local) {
  $("#local").setAttribute("aria-pressed", local);
  $("#web").setAttribute("aria-pressed", !local);
  $("#guide").textContent = local
    ? "Download and unzip Noetica. With Node 24 installed, run npm ci inside the connector folder. Replace both example paths in your agent’s MCP settings."
    : "Add this URL as a Streamable HTTP server in your MCP client.";
  $("pre code").textContent = local
    ? JSON.stringify(
        {
          mcpServers: {
            noetica: {
              command: "node",
              env: {
                NOETICA_MEMORY: "1",
                NOETICA_HOME:
                  paths.folder || "/absolute/private/project-memory",
              },
              args: [
                paths.file || "/absolute/path/to/Noetica/connector/index.mjs",
              ],
            },
          },
        },
        null,
        2,
      )
    : location.origin + "/mcp";
  $("#hint").textContent = local
    ? "This config saves mapped and retrieved evidence on disk. Only share the folder with trusted clients. Remove NOETICA_MEMORY to turn off persistence."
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
// Each sample record supplies both the passage sent to MCP and its display details.
const records = [
  {
    title: "Original target",
    source: "Confluence",
    locator: "Guide plan · v1 · Milestones",
    text: "The original target for the trail guide was May 14 for both editions. Confirm final dates against the regional release table.",
    note: "This is the planning baseline. The later schedule lists two separate dates.",
    links: [2, 5],
  },
  {
    title: "Map review",
    source: "Jira",
    locator: "MAP–42 · Cartography · In review",
    text: "The map review moved to May 21. Before approval, add the missing trail symbol to the legend and send the corrected proof to the editor.",
    note: "May 21 is a review appointment. The ticket has no approval recorded.",
    links: [4, 6],
  },
  {
    title: "Regional releases",
    source: "Snowflake",
    locator: "PUBLISHING.RELEASES · Scheduled rows",
    text: "West edition release date — May 21. East edition release date — May 28. Both rows are scheduled. Neither has a publication timestamp.",
    note: "Use these dates for planning. The table cannot confirm that either edition shipped.",
    links: [0, 5],
  },
  {
    title: "West cover proof",
    source: "SharePoint",
    locator: "Artwork · West · Cover v3",
    text: "The design team approved the sunset lake illustration for the West edition cover. Approval covers the front artwork only.",
    note: "The cover and the trail map have separate reviews. The map ticket is still open.",
    links: [1, 4],
  },
  {
    title: "Editor’s email",
    source: "Gmail",
    locator: "Editorial · Map proof · Hold requested",
    text: "Please hold the map proof until the legend is corrected. The missing trail symbol could delay approval. Send me the revised page for sign-off.",
    note: "The editor identifies a dependency but gives no revised publication date.",
    links: [1, 6],
  },
  {
    title: "East edition",
    source: "Calendar",
    locator: "Publishing calendar · East · May 28",
    text: "The East edition release is booked for May 28. The event covers the East edition only.",
    note: "This agrees with the East row in the schedule. A calendar booking alone cannot establish publication.",
    links: [2, 0],
  },
  {
    title: "Design discussion",
    source: "Team chat",
    locator: "Design · Map proof thread",
    text: "The map legend still needs a fix. One trail symbol is missing from the key. Please check it against the map before sending the next proof.",
    note: "The team describes the same issue as the editor. There is no follow-up confirming the fix.",
    links: [4, 1],
  },
];
const items = records.map((r) => [
  r.title,
  r.text,
  r.source + " · " + r.locator,
]);
const reader = $("#reader");
let origin = null,
  current = -1;
function source(n, label) {
  const b = document.createElement("button");
  b.textContent = label || "[" + (n + 1) + "] " + records[n].source;
  b.title = records[n]?.locator || "Compare scheduled dates";
  b.setAttribute("aria-controls", "reader");
  b.onclick = () => inspect(n, b);
  return b;
}
function placeReader() {
  if (origin) origin.closest("article").append(reader);
}
function closeReader() {
  if (!origin) return;
  const last = origin;
  origin = null;
  current = -1;
  reader.hidden = true;

  last.setAttribute("aria-expanded", "false");
  last.focus({ preventScroll: true });
}
function inspect(i, trigger) {
  if (trigger && !reader.contains(trigger)) {
    if (trigger === origin && current === i) return closeReader();
    origin?.setAttribute("aria-expanded", "false");
    origin = trigger;
  }
  current = i;
  placeReader();
  origin?.setAttribute("aria-expanded", "true");
  const record = records[i],
    body = $("#detail"),
    refs = $("#refs");
  body.replaceChildren();
  refs.replaceChildren();
  $("#context").textContent = record
    ? "Sample " + (i + 1) + " / " + record.source
    : "Sample field / Trail guide";
  $("#topic").textContent = record?.title || "Which date is right?";
  if (record) {
    const meta = document.createElement("div"),
      quote = document.createElement("p"),
      note = document.createElement("p");
    meta.className = "locator";
    meta.textContent = record.locator;
    quote.textContent = record.text;
    note.textContent = record.note;
    body.append(meta, quote, note);
    refs.append(
      "Related ",
      ...record.links.map((n) => source(n)),
      source(7, "Compare dates"),
    );
  } else {
    for (const [name, detail, links] of [
      ["May 14", "Original target for both editions.", [0]],
      [
        "May 21",
        "West scheduled. Map review booked, approval still pending.",
        [2, 1],
      ],
      ["May 28", "East scheduled and on the calendar.", [2, 5]],
    ]) {
      const row = document.createElement("div"),
        date = document.createElement("b"),
        copy = document.createElement("span");
      row.className = "milestone";
      date.textContent = name;
      const end = detail.lastIndexOf(" ");
      const cited = document.createElement("span");
      cited.className = "cited";
      cited.append(
        detail.slice(end + 1) + " ",
        ...links.map((n) => source(n, "[" + (n + 1) + "]")),
      );
      copy.append(detail.slice(0, end + 1), cited);
      row.append(date, copy);
      body.append(row);
    }
    refs.append("What could delay approval? ", source(4), source(6));
  }
  reader.hidden = false;
  reader.focus({ preventScroll: true });
  const bounds = reader.getBoundingClientRect();
  if (bounds.bottom > innerHeight || bounds.top < 74)
    reader.scrollIntoView({ block: "nearest", behavior: "instant" });
}
$(".close").onclick = closeReader;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeReader();
});
const prompts = [...document.querySelectorAll(".questions button")];
const examples = [
  {
    read: "West is scheduled for May 21 [3]. The cover approval [4] has no bearing on this date.",
    note: "West appears in the release table [3] and the cover proof [4]. Only the table gives the date.",
  },
  {
    read: "The expanded schema can now represent this dependency.",
    note: "The editor asks to hold the proof [5]. Chat identifies a missing symbol [7], and the review ticket calls for a correction [2]. A delay is possible, not confirmed.",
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
  if (origin?.closest(".comparison")) closeReader();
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
    locator: i ? "West row" : "§2",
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
    $("#plan").textContent = active
      ? "This browser has Pro sandbox access."
      : "This browser has Free access. Pro keys are device-specific.";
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

const icons = [...document.querySelectorAll(".icon")];
function wires() {
  const box = $(".hero").getBoundingClientRect(),
    title = $("h1 span").getBoundingClientRect(),
    svg = $(".wires");
  svg.replaceChildren();
  icons.forEach((b, i) => {
    const r = b.querySelector("svg").getBoundingClientRect(),
      x = r.left + r.width / 2 - box.left,
      y = r.top + r.height / 2 - box.top,
      side = x < box.width / 2 ? -1 : 1;
    const mobile = box.width <= 780;
    const endX = box.width / 2 + side * title.width * (mobile ? 0.34 : 0.485),
      endY = title.top - box.top + title.height * 0.42;
    const path = document.createElementNS(svg.namespaceURI, "path");
    const gap = side * Math.min(box.width * 0.28, Math.abs(x - endX) * 0.8);
    let d =
      "M" +
      [x, y] +
      " C" +
      [x - gap * 0.62, y, endX + gap * 0.62, endY, endX, endY];
    if (mobile) {
      const edge = box.width * (side < 0 ? 0.045 : 0.955);
      d =
        y < box.height / 2
          ? "M" + [x, y] + " C" + [x, y + 58, endX, endY - 82, endX, endY]
          : "M" +
            [x, y] +
            " C" +
            [edge, y - 42, edge, y + 15, edge, y - 87] +
            " L" +
            [edge, endY + 45] +
            " Q" +
            [edge, endY, endX, endY];
    }
    path.setAttribute("d", d);
    path.setAttribute(
      "stroke",
      ["#ec7e73", "#9785ff", "#e88bbb", "#689ef1"][i % 4],
    );
    path.setAttribute("stroke-dasharray", "3 5");
    path.setAttribute("fill", "none");
    path.setAttribute(
      "opacity",
      b.getAttribute("aria-pressed") === "true" ? "1" : ".55",
    );
    path.setAttribute("stroke-width", "1.6");
    svg.append(path);
  });
}
const sizeObserver = new ResizeObserver(wires);
sizeObserver.observe($(".hero"));
sizeObserver.observe($("h1 span"));
document.fonts.ready.then(wires);
icons.forEach(
  (b) =>
    (b.onclick = () => {
      if (b.matches(".note")) {
        $("#dream").hidden = false;
        b.setAttribute("aria-expanded", "true");
        $("#dream").scrollIntoView();
        return;
      }
      icons.forEach((el) => {
        if (el.dataset.info) el.setAttribute("aria-pressed", String(el === b));
      });
      $("#caption").textContent = b.dataset.info;
      wires();
    }),
);
$("#dismiss").onclick = () => {
  $("#dream").hidden = true;
  $(".note").setAttribute("aria-expanded", "false");
  $(".note").focus();
  $(".hero").scrollIntoView();
};
const sample = [4, 6, 2],
  saved = new Set();
function handoff(switched = false) {
  const selected = [...saved].map((i) => sample[i]);
  document
    .querySelectorAll("[data-step]")
    .forEach((b, i) => b.setAttribute("aria-pressed", String(saved.has(i))));
  $("#count").textContent = saved.size + " / 3 saved";
  $("#answer").textContent = !switched
    ? "Select a source to save it, then switch agents to see what carries over."
    : !saved.size
      ? "No context saved yet. Select a source in Agent A."
      : [
          saved.has(0)
            ? "The editor requests a hold pending a legend fix [1]."
            : "",
          saved.has(1) ? "Design reports a missing trail symbol [2]." : "",
          saved.has(2) ? "West is scheduled for May 21 [3]." : "",
          !saved.has(2)
            ? "I don’t have the release schedule."
            : !saved.has(0) && !saved.has(1)
              ? "I don’t have evidence of a blocker."
              : "Check approval before announcing the date.",
        ]
          .filter(Boolean)
          .join(" ");
  $("#add").disabled = saved.size === 3;
  $("#add").textContent = saved.size === 3 ? "All saved" : "Save next source";
  $("#log").textContent = selected.length
    ? selected
        .map(
          (n) =>
            "[" +
            (sample.indexOf(n) + 1) +
            "] " +
            records[n].source +
            " · " +
            records[n].locator,
        )
        .join("   /   ")
    : "Sample workspace  /  no sources saved";
}
document.querySelectorAll("[data-step]").forEach(
  (b, i) =>
    (b.onclick = () => {
      if (saved.has(i)) saved.delete(i);
      else saved.add(i);
      handoff();
    }),
);
$("#add").onclick = () => {
  if (saved.size < 3) saved.add(sample.findIndex((_, i) => !saved.has(i)));
  handoff();
};
$("#resume").onclick = () => handoff(true);
$("#reset").onclick = () => {
  saved.clear();
  handoff();
};
handoff();
async function account(path, body) {
  const r = await fetch(
    "/account/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.headers.get("content-type")?.includes("json"))
    throw Error("Accounts are available on the hosted site.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Sign in again to continue.");
  return data;
}
async function profile() {
  const { user } = await account("me");
  $("#login").textContent = user ? "my account" : "sign in";
  $("#guest").hidden = !!user;
  $("#profile").hidden = !user;
  const key = user && "noetica.settings." + user.id;
  const form = $("#paths");
  paths = key ? JSON.parse(localStorage.getItem(key) || "{}") : {};
  choose($("#local").getAttribute("aria-pressed") === "true");
  form.reset();
  form.onsubmit = null;
  if (!user) return;
  for (const name of ["file", "folder"])
    form.elements[name].value = paths[name] || "";
  form.onsubmit = (e) => {
    e.preventDefault();
    paths = Object.fromEntries(new FormData(form));
    localStorage.setItem(key, JSON.stringify(paths));
    choose(true);
    location.hash = "connect";
  };
  $("#greeting").textContent = "Welcome, " + user.name;
  $("#member").textContent =
    "Passkey account · Joined " +
    new Date(user.created * 1000).toLocaleDateString();
  $("#max").hidden = !!user.requested;
  $("#receipt").textContent = user.requested
    ? "Max access requested on " +
      new Date(user.requested * 1000).toLocaleDateString()
    : "";
}
async function guard(fn) {
  $("#notice").textContent = "";
  try {
    await fn();
  } catch (e) {
    $("#notice").textContent =
      e.name === "NotAllowedError"
        ? "Passkey request cancelled or timed out."
        : e.message;
  }
}
async function authenticate(register) {
  if (!window.PublicKeyCredential?.parseCreationOptionsFromJSON)
    throw Error(
      "Use a current browser with passkeys and open this site directly over HTTPS.",
    );
  const options = await account("options", {
    action: register ? "register" : "signin",
    name: $("#signup").elements.name.value,
  });
  const credential = register
    ? await navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
      })
    : await navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
      });
  await account("verify", credential.toJSON());
  await profile();
}
$("#signup").onsubmit = (e) => {
  e.preventDefault();
  guard(() => authenticate(true));
};
$("#signin").onclick = () => guard(() => authenticate(false));
$("#logout").onclick = () =>
  guard(async () => {
    await account("logout", {});
    $("#signup").reset();
    $("#max").reset();
    await profile();
  });
$("#max").onsubmit = (e) => {
  e.preventDefault();
  guard(async () => {
    await account("max", Object.fromEntries(new FormData(e.target)));
    await profile();
  });
};
guard(profile);
