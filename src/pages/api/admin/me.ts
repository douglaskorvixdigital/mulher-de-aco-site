// Who is looking at the public site: a signed-in staff member (role, name) or nobody (401).
// The public pages call this from the browser to decide whether to draw their "Add new …" and
// "Edit" buttons. The pages themselves are identical for everyone (cache-safe, no admin markup),
// and the buttons only lead to /admin pages and /api/admin endpoints that check the role again.
import type { APIRoute } from "astro";
import { handle } from "../../../lib/server/admin";
import { can } from "../../../lib/server/staff";

export const GET: APIRoute = async ({ request, url }) =>
  handle(request, url, "view", async (staff) => ({ name: staff.name, role: staff.role, canPublish: can(staff, "publish") }));
