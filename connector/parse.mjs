import { createHash } from "node:crypto";
import { extname } from "node:path";
const cache = new Map();
const clean = (s) =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
function decode(bytes) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? "utf-16le"
      : bytes[0] === 254 && bytes[1] === 255
        ? "utf-16be"
        : "utf8";
  const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  if (text.includes("\0"))
    throw Error("Unsupported binary document. Export as DOCX or PDF.");
  return text;
}
async function html(text) {
  const { load } = await import("cheerio");
  const $ = load(text);
  $("script,style,noscript,template,iframe,svg,nav,[hidden]").remove();
  $("br").replaceWith("\n");
  $("p,div,li,tr,h1,h2,h3,h4,h5,h6,section,pre,blockquote").after("\n");
  $("td,th").after(" | ");
  return $("body").text();
}
export async function normalize(value, depth = 0) {
  if (depth > 50) throw Error("Document nested too deeply");
  if (value == null) return "";
  if (typeof value === "string") {
    const t = value.trim();
    if (!depth && /^[\[{]/.test(t)) {
      let json;
      try {
        json = JSON.parse(t);
      } catch {}
      if (json && typeof json === "object") return normalize(json, 1);
    }
    return /<(?:html|body|div|p|h[1-6]|table|ul|ol|span|ac:|br|strong|a\b)[\s/>]/i.test(
      t,
    )
      ? clean(await html(t))
      : value;
  }
  const next = (v) => normalize(v, depth + 1);
  if (Array.isArray(value))
    return (await Promise.all(value.map(next))).join("\n");
  if (typeof value !== "object") return String(value);
  if (value.type === "text") return value.text || "";
  if (value.type === "hardBreak") return "\n";
  if (value.type === "mention")
    return value.attrs?.text || value.attrs?.id || "";
  if (value.type === "inlineCard") return value.attrs?.url || "";
  if (value.type && Array.isArray(value.content))
    return (await Promise.all(value.content.map(next))).join(
      ["paragraph", "heading"].includes(value.type) ? "" : "\n",
    );
  if (value.fields && (value.fields.description || value.fields.summary))
    return [
      value.key,
      value.fields.summary,
      await next(value.fields.description),
      await next(value.fields.comment?.comments?.map((c) => c.body)),
    ]
      .filter(Boolean)
      .join("\n");
  if (value.body?.storage || value.body?.view || value.body?.atlas_doc_format)
    return [
      value.title,
      await next(
        (value.body.storage || value.body.view)?.value ??
          JSON.parse(value.body.atlas_doc_format.value),
      ),
    ].join("\n");
  if (value.canvasLayout) {
    const layout = value.canvasLayout;
    const parts = [
      ...(layout.horizontalSections || []).flatMap((s) =>
        (s.columns || []).flatMap((c) => c.webparts || c.webParts || []),
      ),
      ...(layout.verticalSection?.webparts || []),
    ];
    return [value.title, await next(parts)].filter(Boolean).join("\n");
  }
  if (value.innerHtml) return next(value.innerHtml);
  if (value.contentType === "html") return html(value.content);
  return (
    await Promise.all(
      Object.entries(value).map(async ([k, v]) => k + ": " + (await next(v))),
    )
  ).join("\n");
}
async function office(bytes, ext) {
  const [{ unzipSync }, { load }] = await Promise.all([
    import("fflate"),
    import("cheerio"),
  ]);
  let total = 0;
  const parts = unzipSync(bytes, {
    filter: (f) => {
      if (
        !/^(word\/(document|footnotes|endnotes|header\d+|footer\d+)|ppt\/slides\/slide\d+|xl\/(sharedStrings|worksheets\/sheet\d+)|content)\.xml$/.test(
          f.name,
        )
      )
        return false;
      total += f.originalSize;
      if (total > 32 * 1024 * 1024 || f.originalSize > 12 * 1024 * 1024)
        throw Error("Office archive too large");
      return true;
    },
  });
  const xml = (k) => load(decode(parts[k]), { xml: true });
  let strings = [];
  if (parts["xl/sharedStrings.xml"]) {
    const $ = xml("xl/sharedStrings.xml");
    strings = $("si")
      .toArray()
      .map((x) => $(x).text());
  }
  const pages = [];
  for (const key of Object.keys(parts).sort((a, b) =>
    a.localeCompare(b, "en", { numeric: true }),
  )) {
    if (key.includes("sharedStrings")) continue;
    const $ = xml(key);
    if (key.startsWith("xl/")) {
      pages.push(
        $("row")
          .toArray()
          .map((row) =>
            $(row)
              .find("c")
              .toArray()
              .map((c) => {
                const v = $(c).find("v").text();
                return (
                  ($(c).attr("r") || "") +
                  "=" +
                  ($(c).attr("t") === "s"
                    ? strings[Number(v)]
                    : v || $(c).find("is").text())
                );
              })
              .join(" | "),
          )
          .join("\n"),
      );
    } else {
      $("w\\:del,w\\:instrText").remove();
      $("w\\:tab,w\\:br,a\\:br,text\\:line-break").replaceWith(" ");
      const p = $("w\\:p,a\\:p,text\\:p,text\\:h");
      pages.push(
        p
          .toArray()
          .map((x) => $(x).text())
          .join("\n"),
      );
    }
  }
  if (!pages.length) throw Error("No readable Office content in " + ext);
  return pages;
}
async function pdf(bytes) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: Uint8Array.from(bytes),
    isEvalSupported: false,
    useSystemFonts: true,
    verbosity: 0,
    isOffscreenCanvasSupported: false,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 500) throw Error("Split PDFs over 500 pages.");
    let cursor = 0,
      total = 0;
    const pages = new Array(doc.numPages);
    await Promise.all(
      Array.from({ length: Math.min(4, doc.numPages) }, async () => {
        while (cursor < doc.numPages) {
          const i = cursor++,
            page = await doc.getPage(i + 1);
          try {
            const { items } = await page.getTextContent();
            pages[i] = items
              .map((x) => (x.str ?? "") + (x.hasEOL ? "\n" : " "))
              .join("");
            total += pages[i].length;
            if (total > 8000000) throw Error("Split long PDF text.");
          } finally {
            page.cleanup();
          }
        }
      }),
    );
    return pages;
  } catch (e) {
    if (e.name === "PasswordException")
      throw Error("Unlock the encrypted PDF first.");
    throw e;
  } finally {
    await task.destroy();
  }
}
export function clearCache() {
  cache.clear();
}
export async function parse(name, bytes) {
  if (bytes.length > 15 * 1024 * 1024) throw Error("15 MB maximum");
  const ext = extname(name).toLowerCase(),
    key = ext + createHash("sha256").update(bytes).digest("hex");
  if (cache.has(key)) {
    const pages = cache.get(key);
    cache.delete(key);
    cache.set(key, pages);
    return pages;
  }
  let pages;
  if (ext === ".pdf") pages = await pdf(bytes);
  else if (/^\.(docx|pptx|xlsx|odt|ods|odp)$/.test(ext))
    pages = await office(bytes, ext);
  else if (/^\.(html?|xhtml)$/.test(ext)) pages = [await html(decode(bytes))];
  else if (ext === ".json")
    pages = [await normalize(JSON.parse(decode(bytes)))];
  else if (/^\.(md|mdx|markdown|txt|csv|tsv|log|rst|yaml|yml|xml)$/.test(ext))
    pages = [decode(bytes)];
  else throw Error("Unsupported format. Export to DOCX, text PDF or UTF-8.");
  pages = Object.freeze(pages.map(clean));
  if (!pages.some(Boolean))
    throw Error("No text found. Run OCR on image-only documents first.");
  const size = pages.reduce((s, p) => s + p.length, 0);
  if (size > 8000000) throw Error("Split long document text.");
  if (size <= 2000000) {
    if (cache.size >= 5) cache.delete(cache.keys().next().value);
    cache.set(key, pages);
  }
  return pages;
}
export function passages(pages, limit = 600) {
  const rows = [];
  for (const [i, page] of pages.entries()) {
    let offset = 0;
    while (offset < page.length) {
      let end = Math.min(offset + limit, page.length);
      if (end < page.length) {
        const window = page.slice(offset, end + 1);
        const pos =
          offset + Math.max(window.lastIndexOf(" "), window.lastIndexOf("\n"));
        if (pos > offset + limit * 0.6) end = pos;
        if (/[\ud800-\udbff]/.test(page[end - 1])) end--;
      }
      const raw = page.slice(offset, end),
        text = raw.trim();
      if (text)
        rows.push({ page: i + 1, offset: offset + raw.indexOf(text), text });
      offset = end;
    }
  }
  return rows;
}
