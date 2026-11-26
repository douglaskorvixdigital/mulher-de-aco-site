// Shared plumbing for /api/admin endpoints: request guard, JSON responses, validation, audit log.
import { HttpError, insert } from "./cms";
import { requireStaff, can, type Action, type Staff } from "./staff";
import { MODULES } from "../modules";
import type { Module } from "../modules";
export { clean } from "../validate";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * Cross-site request guard. Admin endpoints act with the signed-in member's cookies, so a request
 * must prove it comes from this site's own admin UI: same-origin `Origin` header (when present)
 * and the custom `x-mda-admin` header, which a cross-site page cannot set without a CORS
 * preflight this site never grants.
 */
export function guard(request: Request, url: URL) {
  if (request.method === "GET") return;
  const origin = request.headers.get("origin");
  const forwarded = request.headers.get("x-wix-forwarded-url");
  const allowed = new Set([url.origin, forwarded && URL.canParse(forwarded) ? new URL(forwarded).origin : ""].filter(Boolean));
  if (origin && !allowed.has(origin) && !allowed.has(origin.replace(/^https:/, "http:"))) throw new HttpError(403, "Cross-site request refused.");
  if (request.headers.get("x-mda-admin") !== "1") throw new HttpError(403, "Missing admin request header.");
}

/** Run an admin handler: guard, role check, consistent error responses. */
export async function handle(request: Request, url: URL, action: Action, fn: (staff: Staff) => Promise<unknown>) {
  try {
    guard(request, url);
    const staff = await requireStaff(action);
    const out = await fn(staff);
    return out instanceof Response ? out : json(out ?? { ok: true });
  } catch (err: any) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error("admin endpoint failed", err);
    return json({ error: status === 500 ? "Something went wrong while talking to Wix. Your changes were not saved — please try again." : err.message }, status);
  }
}

export function moduleOf(id: string | undefined): Module {
  const m = id ? MODULES[id] : undefined;
  if (!m) throw new HttpError(404, "Unknown content type.");
  return m;
}


export async function audit(staff: Staff, action: string, entity: string, entityId: string, label: string) {
  try {
    await insert("AuditLog", { action, entity, entityId, label: String(label ?? "").slice(0, 200), actor: staff.name || staff.email, at: new Date() });
  } catch (e) {
    console.error("audit log failed", e); // never block the editor's work on the log
  }
}

export { can };
