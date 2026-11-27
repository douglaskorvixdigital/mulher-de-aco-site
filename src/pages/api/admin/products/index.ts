// Shop products on the real Wix Stores catalog. Listing: any staff member. Creating: admins only
// (products are commerce — prices and stock — not editorial drafts).
import type { APIRoute } from "astro";
import { handle, audit } from "../../../../lib/server/admin";
import { listProducts, createProduct } from "../../../../lib/server/products";
import { cleanProduct } from "../../../../lib/product-input";

export const GET: APIRoute = async ({ request, url }) =>
  handle(request, url, "view", async () => ({
    products: (await listProducts()).map((p) => ({ id: p._id, name: p.name, slug: p.slug, visible: !!p.visible, price: p.actualPriceRange?.minValue?.formattedAmount ?? p.actualPriceRange?.minValue?.amount ?? "" })),
  }));

export const POST: APIRoute = async ({ request, url }) =>
  handle(request, url, "publish", async (staff) => {
    const form = cleanProduct(await request.json().catch(() => ({})));
    const product = await createProduct(form);
    await audit(staff, "create", "products", product._id, form.name);
    return { id: product._id, slug: product.slug ?? null };
  });
