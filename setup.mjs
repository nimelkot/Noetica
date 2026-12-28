import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export async function setup(download = false) {
  for (const line of fs
    .readFileSync("models.sha256", "utf8")
    .trim()
    .split(/\r?\n/)) {
    const [file, digest] = line.split(" ");
    const dest = "models/Xenova/" + file;
    if (fs.existsSync(dest) && hash(fs.readFileSync(dest)) === digest) continue;
    if (!download) throw Error("Missing or changed model. Run node setup.mjs");
    const [repo, ...parts] = file.split("/");
    console.log("Fetching", file);
    const response = await fetch(
      "https://huggingface.co/Xenova/" +
        repo +
        "/resolve/main/" +
        parts.join("/"),
    );
    if (!response.ok) throw Error("Download failed " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (hash(bytes) !== digest)
      throw Error("Unexpected model hash for " + file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, bytes);
  }
}
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await setup(true);
