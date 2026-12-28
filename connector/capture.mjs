import { createInterface } from "node:readline";
import { turnSchema } from "./turn.mjs";
import { memory } from "./memory.mjs";
import { isAbsolute } from "node:path";
if (
  process.env.NOETICA_MEMORY !== "1" ||
  !isAbsolute(process.env.NOETICA_HOME || "")
)
  throw Error("Enable memory and choose an absolute project folder first.");
const store = memory(process.env.NOETICA_HOME);
try {
  for await (const line of createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  })) {
    if (!line.trim()) continue;
    try {
      const { agent, ...turn } = turnSchema.strict().parse(JSON.parse(line));
      console.log(JSON.stringify({ id: store.save("turn", turn, agent) }));
    } catch {
      process.exitCode = 1;
      console.error(
        "Could not save turn. Check permissions and the message format.",
      );
    }
  }
} finally {
  store.close();
}
