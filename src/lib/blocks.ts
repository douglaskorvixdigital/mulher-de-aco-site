// The story body format: a list of typed blocks, stored as `{ blocks: [...] }` in an OBJECT field.
// Editors write plain text; a tiny, safe inline syntax is supported: **bold**, *italic*, [text](https://…).
// Everything is escaped before rendering, so content can never inject markup or scripts.
export type Block =
  | { t: "p"; text: string }
  | { t: "h2"; text: string }
  | { t: "h3"; text: string }
  | { t: "quote"; text: string; cite?: string }
  | { t: "image"; src: string; alt?: string; caption?: string; credit?: string; align?: "full" | "left" | "right" }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "gallery"; title?: string; photos: GalleryPhoto[] }
  | { t: "hr" };

/** One photograph of a gallery block: each keeps its own alt text, caption and credit. */
export type GalleryPhoto = { src: string; alt?: string; caption?: string; credit?: string };

export const esc = (s: string) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const safeUrl = (u: string) => (/^(https?:\/\/|mailto:|\/(?!\/))/i.test(u) ? u : "#");

export function inline(text: string): string {
  let out = esc(text);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const url = safeUrl(u.replace(/&amp;/g, "&"));
    const ext = /^https?:/i.test(url);
    return `<a href="${esc(url)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return out;
}

export function blocksOf(v: any): Block[] {
  const arr = Array.isArray(v) ? v : Array.isArray(v?.blocks) ? v.blocks : [];
  return arr.filter((b: any) => b && typeof b.t === "string");
}

/** Where an image sits: across the column, or beside the text that follows it (left or right). */
export const alignOf = (b: any): "full" | "left" | "right" => (b?.align === "left" || b?.align === "right" ? b.align : "full");

export function renderBlocks(v: any, imgSrc: (src: string, w: number, beside?: boolean) => string = (s) => s): string {
  return blocksOf(v)
    .map((b) => {
      switch (b.t) {
        case "p":
          return `<p>${inline(b.text)}</p>`;
        case "h2":
          return `<h2>${inline(b.text)}</h2>`;
        case "h3":
          return `<h3>${inline(b.text)}</h3>`;
        case "quote":
          return `<blockquote><p>${inline(b.text)}</p>${b.cite ? `<cite>${esc(b.cite)}</cite>` : ""}</blockquote>`;
        case "image": {
          if (!b.src) return "";
          const meta = [b.caption && `<span class="cap">${inline(b.caption)}</span>`, b.credit && `<span class="credit">${esc(b.credit)}</span>`].filter(Boolean).join(" ");
          const al = alignOf(b);
          return `<figure class="inline-figure${al === "full" ? "" : ` fig-${al}`}"><img src="${esc(al === "full" ? imgSrc(b.src, 1400) : imgSrc(b.src, 900, true))}" alt="${esc(b.alt ?? "")}" loading="lazy" decoding="async" />${meta ? `<figcaption>${meta}</figcaption>` : ""}</figure>`;
        }
        case "ul":
        case "ol": {
          const items = (Array.isArray(b.items) ? b.items : []).filter((x) => typeof x === "string" && x.trim());
          return items.length ? `<${b.t}>${items.map((x) => `<li>${inline(x)}</li>`).join("")}</${b.t}>` : "";
        }
        case "gallery": {
          // a grid of photographs, each cropped to the same tile and linked to the whole picture
          const photos = (Array.isArray(b.photos) ? b.photos : []).filter((p: any) => p && typeof p.src === "string" && p.src);
          if (!photos.length) return "";
          const figs = photos.map((p: GalleryPhoto) => {
            const meta = [p.caption && `<span class="cap">${inline(p.caption)}</span>`, p.credit && `<span class="credit">${esc(p.credit)}</span>`].filter(Boolean).join(" ");
            return `<figure><a href="${esc(imgSrc(p.src, 1600, true))}" target="_blank" rel="noopener"><img src="${esc(imgSrc(p.src, 800))}" alt="${esc(p.alt ?? "")}" loading="lazy" decoding="async" /></a>${meta ? `<figcaption>${meta}</figcaption>` : ""}</figure>`;
          });
          const title = b.title ? `<h2>${inline(b.title)}</h2>` : "";
          return `<section class="gallery-block" aria-label="${esc(b.title || "Gallery")}">${title}<div class="gallery-grid">${figs.join("")}</div></section>`;
        }
        case "hr":
          return `<hr />`;
        default:
          return "";
      }
    })
    .filter(Boolean)
    .join("\n");
}

export const plainText = (v: any) => blocksOf(v).map((b: any) => b.text ?? (Array.isArray(b.items) ? b.items.join(" ") : b.caption) ?? "").join(" ");
export const readingMinutes = (v: any) => Math.max(1, Math.ceil(plainText(v).split(/\s+/).filter(Boolean).length / 220));

/** Plain or legacy-HTML text fields (RICH_TEXT from earlier seeds) → safe paragraphs. */
export function paragraphs(v: any): string {
  const text = String(v ?? "")
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
  return text
    .split(/\n{1,}/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<p>${inline(s)}</p>`)
    .join("\n");
}

export const lines = (v: any): string[] =>
  (Array.isArray(v) ? v : String(v ?? "").split(/\n/)).map((s: string) => String(s).trim()).filter(Boolean);

/** Editable long text: blank-line or line-separated paragraphs; a line starting "## " is a heading. */
export function textToHtml(v: any): string {
  return lines(v)
    .map((l) => (l.startsWith("## ") ? `<h2>${inline(l.slice(3))}</h2>` : `<p>${inline(l)}</p>`))
    .join("\n");
}
