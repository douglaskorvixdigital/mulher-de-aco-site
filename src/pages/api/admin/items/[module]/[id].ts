// Save, change the status of, or delete one item. Permissions are decided here, on the server:
// editors write drafts and submit them; only admins publish, schedule, unpublish, archive,
// delete, or change content that is already live.
import type { APIRoute } from "astro";
import { handle, moduleOf, clean, audit, can } from "../../../../../lib/server/admin";
import { first, get, update, remove, iso, HttpError } from "../../../../../lib/server/cms";
import { TRANSITIONS, type Transition } from "../../../../../lib/modules";
import type { Action } from "../../../../../lib/server/staff";

const LIVE = ["published", "scheduled"];
const PERMISSION: Record<Transition, Action> = { submit: "submit", return: "approve", publish: "publish", schedule: "schedule", unpublish: "unpublish", archive: "archive", restore: "archive" };

export const PUT: APIRoute = async ({ request, params, url }) =>
  handle(request, url, "edit", async (staff) => {
    const m = moduleOf(params.module);
    const current = await get(m.collection, params.id!);
    if (!current) throw new HttpError(404, "This item no longer exists.");
    if ((LIVE.includes(current.status) || !current.status) && !can(staff, "publish"))
      throw new HttpError(403, "This item is live. Only an administrator can change published content.");
    const data = clean(m, await request.json().catch(() => ({})), { partial: true });
    if (data.slug && data.slug !== current.slug) {
      const clash = await first(m.collection, { slug: data.slug });
      if (clash && clash._id !== current._id) throw new HttpError(409, "Another item already uses this URL slug.");
    }
    const saved = await update(m.collection, current._id, { ...data, ...(m.id === "stories" ? { updatedBy: staff.name } : {}) });
    await audit(staff, "save", m.id, saved._id, saved[m.titleField]);
    return { ok: true, status: saved.status ?? null };
  });

export const POST: APIRoute = async ({ request, params, url }) => {
  const body = await request.clone().json().catch(() => ({}));
  const t = body.action as Transition;
  const perm = PERMISSION[t] ?? "publish";
  return handle(request, url, perm, async (staff) => {
    const m = moduleOf(params.module);
    if (!TRANSITIONS[t]) throw new HttpError(400, "Unknown action.");
    const current = await get(m.collection, params.id!);
    if (!current) throw new HttpError(404, "This item no longer exists.");
    const from = current.status || "published";
    const rule = TRANSITIONS[t];
    if (!(rule.from as readonly string[]).includes(from)) throw new HttpError(409, `This item is ${from}; it can't be moved with “${t}”.`);
    const changes: Record<string, any> = { status: rule.to };
    if (t === "schedule") {
      const when = Date.parse(body.at ?? iso(current[m.dateField ?? "publishAt"]) ?? "");
      if (!m.dateField || !Number.isFinite(when) || when <= Date.now()) throw new HttpError(422, "Choose a publication date in the future to schedule.");
      changes[m.dateField] = new Date(when);
    }
    if (t === "publish" && m.dateField && !current[m.dateField]) changes[m.dateField] = new Date();
    if (t === "publish" && m.id === "women" && current.approvedByProfile !== true)
      throw new HttpError(422, "Tick “Approved by the woman portrayed” before publishing this profile.");
    if (t === "publish" && m.id === "stories" && !(current.body?.blocks?.length)) throw new HttpError(422, "A story needs a body before it can be published.");
    await update(m.collection, current._id, changes);
    await audit(staff, t, m.id, current._id, current[m.titleField]);
    return { ok: true, status: rule.to };
  });
};

export const DELETE: APIRoute = async ({ request, params, url }) =>
  handle(request, url, "delete", async (staff) => {
    const m = moduleOf(params.module);
    const current = await get(m.collection, params.id!);
    if (!current) throw new HttpError(404, "This item no longer exists.");
    if (LIVE.includes(current.status) || !current.status) throw new HttpError(409, "Unpublish or archive this item before deleting it.");
    await remove(m.collection, current._id);
    await audit(staff, "delete", m.id, current._id, current[m.titleField]);
    return { ok: true };
  });
