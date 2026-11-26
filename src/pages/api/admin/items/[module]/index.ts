// Create an item of a module. Every new item starts as a draft, whoever creates it.
import type { APIRoute } from "astro";
import { handle, moduleOf, clean, audit } from "../../../../../lib/server/admin";
import { first, insert, HttpError } from "../../../../../lib/server/cms";
import { slugify } from "../../../../../lib/modules";

export const POST: APIRoute = async ({ request, params, url }) =>
  handle(request, url, "edit", async (staff) => {
    const m = moduleOf(params.module);
    const body = await request.json().catch(() => ({}));
    if (!body.slug && body[m.titleField]) body.slug = slugify(String(body[m.titleField]));
    const data = clean(m, body);
    if (data.slug && (await first(m.collection, { slug: data.slug }))) throw new HttpError(409, "Another item already uses this URL slug. Choose a different one.");
    const item = await insert(m.collection, { ...data, status: "draft", ...(m.id === "stories" ? { updatedBy: staff.name } : {}) });
    await audit(staff, "create", m.id, item._id, data[m.titleField]);
    return { id: item._id };
  });
