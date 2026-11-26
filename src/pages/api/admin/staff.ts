// Staff and roles (administrators only). A person gets access by signing up as a site member with
// the email added here; the role is checked on every admin request.
import type { APIRoute } from "astro";
import { handle, audit } from "../../../lib/server/admin";
import { first, get, insert, update, HttpError } from "../../../lib/server/cms";

export const POST: APIRoute = async ({ request, url }) =>
  handle(request, url, "staff", async (staff) => {
    const b = await request.json().catch(() => ({}));
    const role = b.role === "admin" ? "admin" : b.role === "editor" ? "editor" : null;
    if (b.action === "add") {
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(422, "Enter the email the person signs in with.");
      if (!role) throw new HttpError(422, "Choose a role.");
      if (await first("PortalStaff", { email })) throw new HttpError(409, "This email already has access.");
      const rec = await insert("PortalStaff", { email, name: String(b.name ?? "").slice(0, 80), role, active: true });
      await audit(staff, "staff:add", "staff", rec._id, `${email} (${role})`);
      return { ok: true };
    }
    const rec = await get("PortalStaff", String(b.id ?? ""));
    if (!rec) throw new HttpError(404, "Staff member not found.");
    const self = rec._id === staff.staffId;
    if (b.action === "role") {
      if (!role) throw new HttpError(422, "Choose a role.");
      if (self && role !== "admin") throw new HttpError(409, "You can't remove your own administrator role.");
      await update("PortalStaff", rec._id, { role });
    } else if (b.action === "active") {
      if (self) throw new HttpError(409, "You can't deactivate your own access.");
      await update("PortalStaff", rec._id, { active: !!b.active });
    } else throw new HttpError(400, "Unknown action.");
    await audit(staff, `staff:${b.action}`, "staff", rec._id, rec.email || rec.name || rec._id);
    return { ok: true };
  });
