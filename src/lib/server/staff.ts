// Who is signed in, and what may they do.
//
// Identity: the Wix member session that @wix/astro keeps in cookies (members log in through
// /api/auth/login, Wix's own login page — no password ever touches this code).
// Authorisation: a PortalStaff record (ADMIN-only collection) matching the member's id or login
// email, with role "admin" or "editor". Every admin page and every /api/admin endpoint calls
// requireStaff() on the server; hiding buttons in the UI is a convenience, never the control.
import { members } from "@wix/members";
import { first, HttpError } from "./cms";

import { CAN, can, type Action, type Role } from "../permissions";
export { CAN, can, type Action, type Role };
export interface Staff {
  memberId: string;
  email: string;
  name: string;
  role: Role;
  staffId: string;
}


export async function currentMember(): Promise<{ id: string; email: string; name: string } | null> {
  try {
    const res: any = await members.getCurrentMember({ fieldsets: ["FULL"] } as any);
    const m = res?.member;
    if (!m?._id) return null;
    const name = m.profile?.nickname || [m.contact?.firstName, m.contact?.lastName].filter(Boolean).join(" ") || m.loginEmail || "Member";
    return { id: m._id, email: (m.loginEmail || "").toLowerCase(), name };
  } catch {
    return null; // a visitor (no member session) — not an error
  }
}

export async function getStaff(): Promise<Staff | null> {
  const member = await currentMember();
  if (!member) return null;
  let rec = await first("PortalStaff", { memberId: member.id });
  if (!rec && member.email) rec = await first("PortalStaff", { email: member.email });
  if (!rec || rec.active === false || (rec.role !== "admin" && rec.role !== "editor")) return null;
  return { memberId: member.id, email: member.email, name: rec.name || member.name, role: rec.role, staffId: rec._id };
}

export async function requireStaff(action: Action = "view"): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) throw new HttpError(401, "Sign in with a staff account to continue.");
  if (!can(staff, action)) throw new HttpError(403, "Your role does not allow this action.");
  return staff;
}
