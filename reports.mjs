import { load } from "cheerio";
import fs from "node:fs";
import { createHash } from "node:crypto";
export const reports = [
  "https://www.nasa.gov/news-release/nasas-dart-mission-hits-asteroid-in-first-ever-planetary-defense-test/",
  "https://www.nasa.gov/news-release/nasa-confirms-dart-mission-impact-changed-asteroids-motion-in-space/",
  "https://www.nasa.gov/missions/dart/nasa-study-asteroids-orbit-shape-changed-after-dart-impact/",
].map((url, i) => ({
  url,
  name: ["DART impact", "First orbit estimate", "Orbit & shape study"][i],
  date: ["2022-09-27", "2022-10-11", "2024-03-19"][i],
  start: [0, 1, 0][i],
  end: [16, 13, 16][i],
}));
export async function getReport(report) {
  const cache = ".local/" + report.date + ".html";
  if (!fs.existsSync(cache)) {
    const response = await fetch(report.url);
    if (!response.ok) throw Error("NASA download failed " + response.status);
    fs.mkdirSync(".local", { recursive: true });
    fs.writeFileSync(cache, Buffer.from(await response.arrayBuffer()));
  }
  const bytes = fs.readFileSync(cache);
  const group = createHash("sha256").update(bytes).digest("hex");
  const $ = load(bytes);
  const rows = [];
  $(".entry-content > p").each((j, p) => {
    if (j < report.start || j >= report.end) return;
    const text = $(p).text().replace(/\s+/g, " ").trim();
    if (!text.includes("http") && text.length >= 35 && text.length < 1500)
      rows.push({
        id: group.slice(0, 12) + "-" + j,
        group,
        name: report.name,
        date: report.date,
        url: report.url,
        page: j + 1,
        offset: 0,
        text,
      });
  });
  if (!rows.length) throw Error("No article text found");
  return { ...report, group, rows };
}
