// Page-level gate for /admin pages: returns the staff member, or a redirect Response to send back.
import type { AstroGlobal } from "astro";
import { getStaff, can, type Action, type Staff } from "./staff";

export const STAFF_HINT = "mda_staff";

/** Admin pages are never framed (clickjacking), cached, or indexed. */
export function adminHeaders(Astro: AstroGlobal) {
  Astro.response.headers.set("X-Frame-Options", "DENY");
  Astro.response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  Astro.response.headers.set("Cache-Control", "no-store");
  Astro.response.headers.set("X-Robots-Tag", "noindex, nofollow");
}

export async function gate(Astro: AstroGlobal, action: Action = "view"): Promise<Staff | Response> {
  adminHeaders(Astro);
  const staff = await getStaff();
  if (!staff) return Astro.redirect(`/admin/login?next=${encodeURIComponent(Astro.url.pathname + Astro.url.search)}`);
  if (!can(staff, action)) return new Response("Your role does not have access to this page.", { status: 403 });
  // A hint, not a credential: it only tells the public pages to ASK /api/admin/tools whether to show
  // their editing buttons (so ordinary visitors never trigger that call). Everything is re-checked.
  Astro.cookies.set(STAFF_HINT, "1", { path: "/", sameSite: "lax", secure: Astro.url.protocol === "https:", maxAge: 60 * 60 * 24 * 30 });
  return staff;
}
