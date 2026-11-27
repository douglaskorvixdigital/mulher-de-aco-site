// One Wix Stores product: read (any staff), save, publish/unpublish (visible), delete — admins only.
// Every write reads the product first, so the current revision is always the one sent back.
import type { APIRoute } from "astro";
import { handle, audit } from "../../../../lib/server/admin";
import { HttpError } from "../../../../lib/server/cms";
import { getProduct, updateProduct, setVisible, deleteProduct, shopMeta } from "../../../../lib/server/products";
import { cleanProduct, toForm } from "../../../../lib/product-input";

async function current(id: string | undefined) {
  const p = id ? await getProduct(id) : null;
  if (!p) throw new HttpError(404, "This product no longer exists.");
  return p;
}

export const GET: APIRoute = async ({ request, url, params }) =>
  handle(request, url, "view", async () => {
    const p = await current(params.id);
    const meta = await shopMeta();
    return { product: toForm(p, { featured: meta.featured.includes(p._id), order: meta.order[p._id] ?? null }) };
  });

export const PUT: APIRoute = async ({ request, url, params }) =>
  handle(request, url, "publish", async (staff) => {
    const p = await current(params.id);
    const form = cleanProduct(await request.json().catch(() => ({})));
    const saved = await updateProduct(p, form);
    await audit(staff, "save", "products", p._id, form.name);
    return { ok: true, visible: !!saved.visible, slug: saved.slug ?? p.slug };
  });

export const POST: APIRoute = async ({ request, url, params }) =>
  handle(request, url, "publish", async (staff) => {
    const { action } = await request.json().catch(() => ({}));
    if (action !== "publish" && action !== "unpublish") throw new HttpError(400, "Unknown action.");
    const p = await current(params.id);
    const saved = await setVisible(p, action === "publish");
    await audit(staff, action, "products", p._id, p.name);
    return { ok: true, visible: !!saved.visible };
  });

export const DELETE: APIRoute = async ({ request, url, params }) =>
  handle(request, url, "delete", async (staff) => {
    const p = await current(params.id);
    await deleteProduct(p._id);
    await audit(staff, "delete", "products", p._id, p.name);
    return { ok: true };
  });
