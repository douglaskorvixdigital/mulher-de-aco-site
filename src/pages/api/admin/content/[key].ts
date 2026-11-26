// Site content (Home, settings, institutional and legal pages): save a draft, publish it.
// Only keys that exist in DEFAULTS are accepted, with the same value types, so an edit can change
// words, links and order — never the page's structure.
import type { APIRoute } from "astro";
import { handle, audit } from "../../../../lib/server/admin";
import { first, insert, update, HttpError } from "../../../../lib/server/cms";
import { DEFAULTS, type ContentKey } from "../../../../lib/server/content";

const ADMIN_ONLY: ContentKey[] = ["settings", "privacy", "terms", "cookies"];

function sanitize(key: ContentKey, input: any) {
  const base: any = DEFAULTS[key];
  const out: any = {};
  for (const [k, def] of Object.entries(base)) {
    if (!(k in (input ?? {}))) continue;
    const v = input[k];
    if (typeof def === "string") out[k] = String(v ?? "").slice(0, 20000);
    else if (typeof def === "boolean") out[k] = !!v;
    else if (Array.isArray(def)) {
      if (k === "sections") {
        const ids = new Set((def as any[]).map((s) => s.id));
        const seen = new Set<string>();
        out[k] = (Array.isArray(v) ? v : []).filter((s: any) => ids.has(s?.id) && !seen.has(s.id) && seen.add(s.id)).map((s: any) => ({ id: s.id, visible: s.visible !== false }));
        for (const s of def as any[]) if (!seen.has(s.id)) out[k].push({ ...s, visible: false }); // never lose a section
      } else if (k === "social") {
        out[k] = (Array.isArray(v) ? v : []).map((s: any) => ({ label: String(s?.label ?? "").slice(0, 40), url: String(s?.url ?? "").trim() })).filter((s: any) => s.label && /^https?:\/\//.test(s.url)).slice(0, 12);
      } else {
        out[k] = (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((s: any) => String(s).trim()).filter(Boolean).slice(0, 30);
      }
    }
  }
  return out;
}

const keyOf = (k?: string): ContentKey => {
  if (!k || !(k in DEFAULTS)) throw new HttpError(404, "Unknown page.");
  return k as ContentKey;
};

export const PUT: APIRoute = async ({ request, params, url }) => {
  const key = (params.key && params.key in DEFAULTS ? params.key : "home") as ContentKey;
  return handle(request, url, ADMIN_ONLY.includes(key) ? "settings" : "edit", async (staff) => {
    const k = keyOf(params.key);
    const draft = sanitize(k, (await request.json().catch(() => ({}))).draft);
    const rec = await first("SiteContent", { key: k });
    if (rec) await update("SiteContent", rec._id, { draft: { ...(rec.draft ?? rec.published ?? {}), ...draft }, updatedBy: staff.name });
    else await insert("SiteContent", { key: k, draft, updatedBy: staff.name });
    await audit(staff, "save-draft", "content", k, k);
    return { ok: true };
  });
};

export const POST: APIRoute = async ({ request, params, url }) =>
  handle(request, url, "publish", async (staff) => {
    const k = keyOf(params.key);
    const rec = await first("SiteContent", { key: k });
    if (!rec?.draft) throw new HttpError(409, "There is no saved draft to publish.");
    await update("SiteContent", rec._id, { published: rec.draft, publishedAt: new Date(), updatedBy: staff.name });
    await audit(staff, "publish", "content", k, k);
    return { ok: true };
  });
