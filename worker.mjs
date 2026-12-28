import { billing, webhook, pro, compare, compareTool } from "./billing.mjs";
import { map, schema } from "./connector/field.mjs";
const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export default {
  async fetch(req, env = {}) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/account/"))
      return (await import("./web/accounts.mjs")).account(req, env);
    if (url.pathname === "/stripe/webhook") return webhook(req, env);
    if (url.pathname === "/billing" || url.pathname === "/checkout")
      return billing(req, env, url.pathname);
    if (url.pathname === "/access") return reply({ pro: await pro(req, env) });
    if (url.pathname !== "/mcp")
      return new Response("Not found", { status: 404 });
    if (req.headers.has("origin") && req.headers.get("origin") !== url.origin)
      return reply({}, 403);
    if (req.method !== "POST")
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return reply({}, 415);
    let body = "",
      size = 0,
      data;
    const decoder = new TextDecoder();
    try {
      for await (const chunk of req.body) {
        size += chunk.byteLength;
        if (size > 98304) return reply({}, 413);
        body += decoder.decode(chunk, { stream: true });
      }
      data = JSON.parse(body + decoder.decode());
    } catch {
      return reply(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        },
        400,
      );
    }
    const { method, id, params } = data || {};
    const error = (code, message) =>
      reply({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
    if (data?.jsonrpc !== "2.0" || typeof method !== "string")
      return error(-32600, "Invalid request");
    if (id === undefined) return new Response(null, { status: 202 });
    const ok = (result) => reply({ jsonrpc: "2.0", id, result });
    switch (method) {
      case "initialize":
        return ok({
          protocolVersion: ["2025-03-26", "2025-06-18", "2025-11-25"].includes(
            params?.protocolVersion,
          )
            ? params.protocolVersion
            : "2025-11-25",
          capabilities: { tools: {} },
          serverInfo: { name: "noetica-web", version: "1.0.0" },
        });
      case "ping":
        return ok({});
      case "tools/list":
        return ok({
          tools: [
            ...((await pro(req, env)) ? [compareTool] : []),
            {
              name: "map_context",
              description:
                "Rank excerpts and link shared concepts. Only send evidence approved for this remote endpoint. Never send credentials.",
              inputSchema: schema,
              annotations: { readOnlyHint: true, openWorldHint: false },
            },
          ],
        });
      case "tools/call":
        if (params?.name === "compare_claims") {
          if (!(await pro(req, env)))
            return error(-32003, "Active sandbox Pro key required");
          try {
            return ok({
              content: [
                {
                  type: "text",
                  text: JSON.stringify(compare(params.arguments)),
                },
              ],
            });
          } catch {
            return error(-32602, "Invalid claims");
          }
        }
        if (params?.name !== "map_context")
          return error(-32602, "Unknown tool");
        try {
          return ok({
            content: [
              { type: "text", text: JSON.stringify(map(params.arguments)) },
            ],
          });
        } catch {
          return error(-32602, "Invalid query or evidence");
        }
      default:
        return error(-32601, "Method unavailable");
    }
  },
};
