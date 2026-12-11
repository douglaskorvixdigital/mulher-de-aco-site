// Input validation for editorial modules. Pure, so it is unit-tested.
import { slugify, type Module } from "./modules";
import { blocksOf } from "./blocks";
import { HttpError } from "./http-error";

/** Wix Media references (wix:image://…, wix:audio://…) or web links — never javascript: or data: URLs. */
const MEDIA_URL = /^(https:\/\/|wix:(image|audio|video|document):\/\/|\/(?!\/))/i;
const str = (v: any, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const BLOCK_TYPES = new Set(["p", "h2", "h3", "quote", "image", "hr", "ul", "ol", "gallery"]);

/** One body block, reduced to the fields its type uses. Unknown types and unsafe image sources are dropped. */
function cleanBlock(b: any) {
  if (!BLOCK_TYPES.has(b.t)) return null;
  switch (b.t) {
    case "hr": return { t: "hr" };
    case "image": return MEDIA_URL.test(String(b.src ?? "")) ? { t: "image", src: String(b.src), alt: str(b.alt, 300), caption: str(b.caption, 500), credit: str(b.credit, 200) } : null;
    case "ul": case "ol": { const items = (Array.isArray(b.items) ? b.items : []).map((s: any) => str(s, 2000).trim()).filter(Boolean).slice(0, 100); return items.length ? { t: b.t, items } : null; }
    case "gallery": {
      const photos = (Array.isArray(b.photos) ? b.photos : []).filter((p: any) => p && MEDIA_URL.test(String(p.src ?? ""))).slice(0, 30)
        .map((p: any) => ({ src: String(p.src), alt: str(p.alt, 300), caption: str(p.caption, 500), credit: str(p.credit, 200) }));
      return photos.length ? { t: "gallery", title: str(b.title, 200), photos } : null;
    }
    case "quote": return { t: "quote", text: str(b.text, 5000), cite: str(b.cite, 200) };
    default: return { t: b.t, text: str(b.text, 20000) };
  }
}

/** Keep only the module's fields, coerce types, check required fields and limits. */
export function clean(m: Module, input: Record<string, any>, { partial = false } = {}) {
  const out: Record<string, any> = {};
  const errors: Record<string, string> = {};
  for (const f of m.fields) {
    if (!(f.key in input)) {
      if (!partial && f.required) errors[f.key] = `${f.label} is required.`;
      continue;
    }
    let v = input[f.key];
    switch (f.type) {
      case "boolean": v = !!v; break;
      case "number": v = v === "" || v == null ? null : Number(v); if (v != null && !Number.isFinite(v)) errors[f.key] = `${f.label} must be a number.`; break;
      case "blocks": v = { blocks: blocksOf(v).slice(0, 500).map(cleanBlock).filter(Boolean) }; break;
      case "images": v = (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((s: any) => String(s ?? "").trim()).filter(Boolean).slice(0, 30); if (v.some((s: string) => !MEDIA_URL.test(s))) errors[f.key] = `${f.label}: choose images from the media library.`; break;
      case "media": v = String(v ?? "").trim(); if (v && !MEDIA_URL.test(v)) errors[f.key] = `${f.label} must be a file from the media library or an https:// link.`; break;
      case "list": v = (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((s: string) => String(s).trim()).filter(Boolean).slice(0, 50); break;
      case "slug": v = slugify(String(v ?? "")); break;
      case "url": v = String(v ?? "").trim(); if (v && !/^https?:\/\//i.test(v)) errors[f.key] = `${f.label} must start with https://`; break;
      case "datetime": v = v ? new Date(v) : null; if (v && isNaN(v.getTime())) errors[f.key] = `${f.label} is not a valid date.`; break;
      case "date": v = v ? new Date(String(v).slice(0, 10) + "T00:00:00Z") : null; if (v && isNaN(v.getTime())) errors[f.key] = `${f.label} is not a valid date.`; break;
      case "time": v = String(v ?? "").trim(); if (v && !/^\d{1,2}:\d{2}$/.test(v)) errors[f.key] = `${f.label} must look like 19:30.`; break;
      case "select": v = v == null ? "" : String(v); if (v && f.options?.length && !f.options.some((o) => o.value === v)) errors[f.key] = `${f.label}: choose one of the options.`; break;
      default: v = v == null ? "" : String(v);
    }
    if (typeof v === "string" && f.max && v.length > f.max * 1.5) errors[f.key] = `${f.label} is too long.`;
    const empty = v === "" || v == null || (f.type === "blocks" && !v.blocks.length);
    if (f.required && empty) errors[f.key] = `${f.label} is required.`;
    out[f.key] = v;
  }
  if (Object.keys(errors).length) throw Object.assign(new HttpError(422, Object.values(errors)[0]), { errors });
  return out;
}

/** A "return to" path from the query string, kept only when it is a path on this site
 *  ("/magazine", "/events#podcast") — never "//other.host", a scheme, or a backslash trick. */
export function safeReturn(v: string | null | undefined): string | undefined {
  const s = String(v ?? "");
  return /^\/(?![/\\])[\w\-./?=&#%]*$/.test(s) && s.length <= 200 ? s : undefined;
}
