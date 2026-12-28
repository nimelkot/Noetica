import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import worker from "./worker.mjs";
import { pathToFileURL } from "node:url";
export function preview(env = process.env) {
  return createServer(async (req, res) => {
    try {
      const host = "127.0.0.1:" + req.socket.localPort;
      if (req.headers.host !== host) {
        res.writeHead(403).end();
        return;
      }
      const url = new URL(req.url, "http://" + host);
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      if (/^\/[\w-]+\.(html|css|js|svg)$/.test(path)) {
        const data = await readFile(new URL("./site" + path, import.meta.url));
        res
          .writeHead(200, {
            "Content-Type":
              {
                html: "text/html",
                css: "text/css",
                js: "text/javascript",
                svg: "image/svg+xml",
              }[path.split(".").pop()] + "; charset=utf-8",
          })
          .end(data);
        return;
      }
      const out = await worker.fetch(
        new Request(url, {
          headers: req.headers,
          method: req.method,
          body: ["GET", "HEAD"].includes(req.method) ? undefined : req,
          duplex: "half",
        }),
        env,
      );
      res
        .writeHead(out.status, Object.fromEntries(out.headers))
        .end(Buffer.from(await out.arrayBuffer()));
    } catch {
      res.writeHead(404).end();
    }
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  preview().listen(8792, "127.0.0.1");
