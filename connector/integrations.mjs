import { normalize } from "./parse.mjs";
function gmailText(p) {
  if (!p || p.filename) return "";
  if (p.mimeType === "text/plain" && p.body?.data)
    return Buffer.from(p.body.data, "base64url").toString("utf8");
  return (p.parts || []).map(gmailText).filter(Boolean).join("\n");
}
export async function searchProvider(alias, s, q, token, request = fetch) {
  const query = encodeURIComponent(q);
  async function api(url, body, headers = {}) {
    const res = await request(url, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Error("Provider unavailable");
    const data = await res.json();
    if (data.ok === false) throw Error("Search rejected");
    return data;
  }
  const records = [];
  const add = (locator, text, thread) => {
    if (text?.trim() && locator)
      records.push({
        source: alias,
        locator: String(locator).slice(0, 500),
        text: text.trim(),
        ...(thread ? { thread: alias + "/" + thread } : {}),
      });
  };
  switch (s.provider) {
    case "gmail": {
      const root = "https://gmail.googleapis.com/gmail/v1/users/me";
      const result = await api(root + "/messages?maxResults=5&q=" + query);
      const ids = [...new Set((result.messages || []).map((m) => m.threadId))];
      const threads = await Promise.all(
        ids.map((id) =>
          api(root + "/threads/" + encodeURIComponent(id) + "?format=full"),
        ),
      );
      for (const t of threads)
        for (const m of t.messages || []) {
          const header = (k) =>
            m.payload?.headers?.find((h) => h.name.toLowerCase() === k)
              ?.value || "";
          add(
            "gmail:" + m.id,
            [
              header("Subject"),
              header("Date"),
              header("From"),
              gmailText(m.payload) || m.snippet,
            ].join("\n"),
            t.id,
          );
        }
      break;
    }
    case "outlook": {
      const data = await api(
        "https://graph.microsoft.com/v1.0/me/messages?$top=12&$select=id,conversationId,subject,from,receivedDateTime,body,webLink&$search=" +
          encodeURIComponent(JSON.stringify(q)),
        undefined,
        { Prefer: 'outlook.body-content-type="text"' },
      );
      for (const m of data.value)
        add(
          m.webLink || m.id,
          [
            m.subject,
            m.receivedDateTime,
            m.from?.emailAddress?.address,
            m.body?.content,
          ].join("\n"),
          m.conversationId,
        );
      break;
    }
    case "teams":
    case "sharepoint": {
      const type = s.provider === "teams" ? "chatMessage" : "driveItem";
      const data = await api("https://graph.microsoft.com/v1.0/search/query", {
        requests: [
          { entityTypes: [type], query: { queryString: q }, from: 0, size: 15 },
        ],
      });
      for (const result of data.value)
        for (const box of result.hitsContainers)
          for (const hit of box.hits || []) {
            const r = hit.resource;
            add(
              r.webUrl || hit.hitId,
              [
                r.name || r.subject || "",
                await normalize(r.body?.content || hit.summary || ""),
              ].join("\n"),
              r.replyToId || r.chatId,
            );
          }
      break;
    }
    case "slack": {
      const data = await api(
        "https://slack.com/api/search.messages?count=20&query=" + query,
      );
      for (const m of data.messages.matches)
        add(m.permalink, m.text, m.channel.id + "/" + (m.thread_ts || m.ts));
      break;
    }
    case "notion": {
      const root = "https://api.notion.com/v1",
        headers = { "Notion-Version": "2025-09-03" };
      const result = await api(
        root + "/search",
        {
          query: q,
          filter: { property: "object", value: "page" },
          page_size: 2,
        },
        headers,
      );
      for (const page of result.results) {
        const title =
          Object.values(page.properties || {})
            .find((x) => x.type === "title")
            ?.title.map((t) => t.plain_text)
            .join("") || "Page";
        const blocks = await api(
          root +
            "/blocks/" +
            encodeURIComponent(page.id) +
            "/children?page_size=50",
          undefined,
          headers,
        );
        for (const b of blocks.results) {
          const t = b[b.type]?.rich_text?.map((x) => x.plain_text).join("");
          if (t)
            add(
              page.url + "#" + b.id.replaceAll("-", ""),
              title + "\n" + t,
              page.id,
            );
        }
      }
      break;
    }
    case "api": {
      const url = new URL(s.url);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !s.argument
      )
        throw Error();
      url.searchParams.set(s.argument, q);
      const result = await api(url.href);
      add(alias + " search", await normalize(result));
      break;
    }
    default:
      throw Error();
  }
  return records;
}
