const $ = (s) => document.querySelector(s);
function choose(local) {
  $("#local").setAttribute("aria-pressed", local);
  $("#web").setAttribute("aria-pressed", !local);
  $("#guide").textContent = local
    ? "Download and unzip Noetica. With Node 24 installed, run npm ci inside the connector folder. Replace the example path in your agent’s MCP settings."
    : "Add this URL as a Streamable HTTP server in your MCP client.";
  $("code").textContent = local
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
      "Remote mode maps submitted excerpts only. Never send credentials.";
  $("#copy").textContent = local ? "Copy configuration" : "Copy endpoint";
}
choose(true);
$("#local").onclick = () => choose(true);
$("#web").onclick = () => choose(false);
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("code").textContent);
    $("#copy").textContent = "Copied ✓";
  } catch {
    $("#copy").textContent = "Select and copy manually";
  }
};
fetch("/billing")
  .then((r) => r.json())
  .then(({ enabled, test }) => {
    if (enabled && test) {
      $("#pay").href = "/checkout";
      $("#pay").textContent = "Test checkout ↗";
    }
  });
const canvas = $("canvas"),
  ctx = canvas.getContext("2d");
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = Math.min(2, devicePixelRatio);
  canvas.width = w * d;
  canvas.height = h * d;
  ctx.scale((d * w) / 640, (d * h) / 640);
  let seed = 133;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 1700; j++) {
    const a = rand() * 6.28,
      r = 300 * Math.sqrt(rand());
    ctx.fillStyle = "rgba(203,182,255," + 0.45 * rand() + ")";
    ctx.fillRect(320 + r * Math.sin(a), 320 + r * Math.cos(a), 1.3, 1.3);
  }
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, k, color] of [
    [260, 254, -0.7, "131,99,255"],
    [389, 289, 0.63, "245,128,82"],
    [316, 395, 2.85, "164,88,215"],
  ]) {
    let glow = ctx.createRadialGradient(x, y, 0, x, y, 195);
    glow.addColorStop(0, "rgba(" + color + ",.27)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 640, 640);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k);
    for (let i = 0; i < 44; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 180; j++) {
        const t = (j * Math.PI) / 90,
          r =
            (14 + i * 4.6) *
            (1 +
              0.115 * Math.sin(3 * t + i * 0.04) +
              0.065 * Math.cos(2 * t + i * 0.065));
        ctx.lineTo(0.86 * r * Math.cos(t), 1.22 * r * Math.sin(t));
      }
      ctx.strokeStyle = "rgba(" + color + "," + (0.74 - i * 0.015) + ")";
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const [x, y] of [
    [205, 160],
    [506, 224],
    [352, 493],
    [122, 384],
    [538, 378],
    [260, 254],
    [389, 289],
    [316, 395],
  ]) {
    ctx.strokeStyle = "#fce7ff77";
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(321, 314);
    ctx.stroke();
  }
  for (const [x, y, r] of [
    [260, 254, 5],
    [389, 289, 5],
    [316, 395, 5],
    [321, 314, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#ebacfd";
    ctx.shadowBlur = 22;
    ctx.fill();
  }
}
new ResizeObserver(draw).observe(canvas);
