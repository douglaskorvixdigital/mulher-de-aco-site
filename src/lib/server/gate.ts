// Page-level gate for /admin pages: returns the staff member, or a redirect Response to send back.
import type { AstroGlobal } from "astro";
import { getStaff, can, type Action, type Staff } from "./staff";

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
  return staff;
}
