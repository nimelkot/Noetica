import { readFile, writeFile } from "node:fs/promises";
import { map } from "./connector/field.mjs";
const example = JSON.parse(await readFile("connector/example.json", "utf8"));
const html = await readFile("connector/view.html", "utf8");
await writeFile(
  "site/example.html",
  html.replace("/*DATA*/null", () =>
    JSON.stringify(map(example)).replaceAll("<", "\\u003c"),
  ),
);
