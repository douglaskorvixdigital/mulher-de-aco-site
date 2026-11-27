// Server-only product management on the site's real Wix Stores catalog (Catalog V3) — no local
// product database. Elevated calls: only /api/admin/products (after requireStaff) and staff
// previews reach this module. Featured products and the shop's display order are a small record in
// the SiteContent collection (Wix Stores has no such fields), applied by the public /shop page.
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/create-product-with-inventory
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/update-product-with-inventory
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/get-product
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/query-products
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/delete-product
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/categories/bulk-add-item-to-categories
import { auth } from "@wix/essentials";
import { productsV3 } from "@wix/stores";
import { categories } from "@wix/categories";
import { first, insert, update } from "./cms";
import { STORES_APP_ID, createPayload, updatePayload, type ProductForm } from "../product-input";

const FIELDS = ["CURRENCY", "MEDIA_ITEMS_INFO", "DESCRIPTION", "DIRECT_CATEGORIES_INFO", "URL"] as any;
const TREE = { appNamespace: "@wix/stores", treeKey: null } as any;

const elevated = {
  get: auth.elevate(productsV3.getProduct as any) as (id: string, o?: any) => Promise<any>,
  bySlug: auth.elevate(productsV3.getProductBySlug as any) as (slug: string, o?: any) => Promise<any>,
  query: auth.elevate(productsV3.queryProducts as any) as (o?: any) => any,
  create: auth.elevate(productsV3.createProductWithInventory as any) as (p: any, o?: any) => Promise<any>,
  update: auth.elevate(productsV3.updateProductWithInventory as any) as (id: string, p: any, o?: any) => Promise<any>,
  remove: auth.elevate(productsV3.deleteProduct as any) as (id: string) => Promise<any>,
  addToCategories: auth.elevate(categories.bulkAddItemToCategories as any) as (item: any, o: any) => Promise<any>,
  removeFromCategories: auth.elevate(categories.bulkRemoveItemFromCategories as any) as (item: any, o: any) => Promise<any>,
};

/** Every product, hidden ones included (newest first). */
export async function listProducts(): Promise<any[]> {
  const res = await elevated.query({ fields: ["CURRENCY", "MEDIA_ITEMS_INFO"] }).descending("_createdDate").limit(100).find();
  return res.items ?? [];
}

export async function getProduct(id: string): Promise<any | null> {
  try {
    return (await elevated.get(id, { fields: FIELDS })) ?? null;
  } catch {
    return null;
  }
}

/** A hidden product (a draft), for a staff preview of its public page. */
export async function getProductBySlugAsStaff(slug: string, fields: readonly string[]): Promise<any | null> {
  try {
    return (await elevated.bySlug(slug, { fields }))?.product ?? null;
  } catch {
    return null;
  }
}

async function setCategory(productId: string, next: string, previous = "") {
  if (next === previous) return;
  const item = { catalogItemId: productId, appId: STORES_APP_ID };
  if (previous) await elevated.removeFromCategories(item, { categoryIds: [previous], treeReference: TREE }).catch((e) => console.error("category remove failed", e));
  if (next) await elevated.addToCategories(item, { categoryIds: [next], treeReference: TREE });
}

export async function createProduct(f: ProductForm) {
  const res = await elevated.create(createPayload(f), { fields: FIELDS });
  const product = res.product ?? res;
  if (f.categoryId) await setCategory(product._id, f.categoryId);
  await setShopMeta(product._id, f);
  return product;
}

export async function updateProduct(current: any, f: ProductForm) {
  const res = await elevated.update(current._id, updatePayload(f, current), { fields: FIELDS });
  const product = res.product ?? res;
  await setCategory(current._id, f.categoryId, current.directCategoriesInfo?.categories?.[0]?._id ?? "");
  await setShopMeta(current._id, f);
  return product;
}

export async function setVisible(current: any, visible: boolean) {
  const res = await elevated.update(current._id, { _id: current._id, revision: current.revision, visible });
  return res.product ?? res;
}

export async function deleteProduct(id: string) {
  await elevated.remove(id);
  const meta = await shopMeta();
  if (meta.featured.includes(id) || id in meta.order) {
    delete meta.order[id];
    await saveShopMeta({ featured: meta.featured.filter((x) => x !== id), order: meta.order });
  }
}

// ── Featured + display order (SiteContent key "shopOrder") ─────────────────────────────────────
export interface ShopMeta { featured: string[]; order: Record<string, number> }
const KEY = "shopOrder";

export async function shopMeta(): Promise<ShopMeta> {
  try {
    const rec = await first("SiteContent", { key: KEY });
    const p = rec?.published ?? {};
    return { featured: Array.isArray(p.featured) ? p.featured.map(String) : [], order: p.order && typeof p.order === "object" ? { ...p.order } : {} };
  } catch {
    return { featured: [], order: {} };
  }
}

async function saveShopMeta(meta: ShopMeta) {
  const rec = await first("SiteContent", { key: KEY });
  if (rec) await update("SiteContent", rec._id, { published: meta, draft: meta });
  else await insert("SiteContent", { key: KEY, published: meta, draft: meta });
}

async function setShopMeta(id: string, f: ProductForm) {
  const meta = await shopMeta();
  const was = { featured: meta.featured.includes(id), order: meta.order[id] ?? null };
  if (was.featured === f.featured && was.order === f.order) return;
  meta.featured = f.featured ? [...new Set([...meta.featured, id])] : meta.featured.filter((x) => x !== id);
  if (f.order == null) delete meta.order[id];
  else meta.order[id] = f.order;
  await saveShopMeta(meta);
}
