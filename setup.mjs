import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export async function setup(download = false) {
  const modelPath = "models/qwen.gguf";
  const digestQwen =
    "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e";
  async function validModel(file) {
    if (!fs.existsSync(file)) return false;
    const sha = createHash("sha256");
    for await (const b of fs.createReadStream(file)) sha.update(b);
    return sha.digest("hex") === digestQwen;
  }
  if (!(await validModel(modelPath))) {
    if (!download) throw Error("Run npm run models to install Qwen");
    fs.mkdirSync("models", { recursive: true });
    const { pipeline } = await import("node:stream/promises");
    console.log("Downloading Qwen 2.5 1.5B (1.12 GB)");
    const response = await fetch(
      "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    );
    if (!response.ok) throw Error("Qwen download failed");
    await pipeline(response.body, fs.createWriteStream(modelPath + ".part"));
    if (!(await validModel(modelPath + ".part")))
      throw Error("Unexpected Qwen digest");
    fs.renameSync(modelPath + ".part", modelPath);
  }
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
