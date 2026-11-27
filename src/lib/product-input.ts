// Product form ↔ Wix Stores Catalog V3. Pure (no Wix imports), so the rules are unit-tested; the
// server half is src/lib/server/products.ts. Shapes follow the Products V3 docs:
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/create-product-with-inventory
// docs: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/update-product-with-inventory
import { HttpError } from "./http-error";

export const STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e"; // Wix Stores, per the Categories API docs

export interface ProductImage { id?: string; url: string }
export interface ProductForm {
  name: string;
  description: string;
  images: ProductImage[];
  categoryId: string;
  price: string; // regular price
  salePrice: string; // optional: what the customer pays when on sale
  sku: string;
  stockMode: "status" | "quantity";
  inStock: boolean;
  quantity: number | null;
  /** Editing an existing product: stock is written only when the editor touched it, so a product
   *  that tracks quantities is never switched to in/out-of-stock by an unrelated save. */
  stockChanged: boolean;
  ribbon: string;
  visible: boolean;
  featured: boolean;
  order: number | null;
}

const money = (v: any) => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return "";
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  return s;
};
const IMAGE_URL = /^(https:\/\/|wix:image:\/\/)/i;

/** Validate and normalise the admin form. Throws 422 with a readable first error. */
export function cleanProduct(input: Record<string, any>): ProductForm {
  const errors: string[] = [];
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) errors.push("Product name is required.");
  const description = String(input.description ?? "").slice(0, 8000);
  const images = (Array.isArray(input.images) ? input.images : [])
    .map((i: any) => (typeof i === "string" ? { url: i } : { id: i?.id ? String(i.id) : undefined, url: String(i?.url ?? "") }))
    .filter((i: ProductImage) => i.id || IMAGE_URL.test(i.url))
    .slice(0, 15);
  const price = money(input.price);
  if (price === null || price === "") errors.push("Enter a price, for example 25 or 25.90.");
  const salePrice = money(input.salePrice);
  if (salePrice === null) errors.push("The sale price must be a number, for example 19.90.");
  if (price && salePrice && Number(salePrice) >= Number(price)) errors.push("The sale price must be lower than the regular price.");
  const stockMode = input.stockMode === "quantity" ? "quantity" : "status";
  const q = input.quantity === "" || input.quantity == null ? null : Number(input.quantity);
  if (stockMode === "quantity" && (q == null || !Number.isInteger(q) || q < 0 || q > 99999)) errors.push("Enter how many are in stock (a whole number from 0).");
  const order = input.order === "" || input.order == null ? null : Number(input.order);
  if (order != null && !Number.isFinite(order)) errors.push("Display order must be a number.");
  const categoryId = String(input.categoryId ?? "").trim();
  if (categoryId && !/^[\w-]{6,64}$/.test(categoryId)) errors.push("Choose a category from the list.");
  if (errors.length) throw Object.assign(new HttpError(422, errors[0]), { errors });
  return {
    name,
    description,
    images,
    categoryId,
    price: price as string,
    salePrice: (salePrice as string) || "",
    sku: String(input.sku ?? "").trim().slice(0, 40),
    stockMode,
    inStock: input.inStock !== false,
    quantity: stockMode === "quantity" ? (q as number) : null,
    stockChanged: input.stockChanged !== false,
    ribbon: String(input.ribbon ?? "").trim().slice(0, 30),
    visible: !!input.visible,
    featured: !!input.featured,
    order,
  };
}

/** Plain text (blank line = new paragraph) → the rich-content nodes a product description takes. */
export function descriptionNodes(text: string) {
  const paras = String(text ?? "").split(/\n\s*\n/).map((s) => s.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  return {
    nodes: paras.map((p, i) => ({ type: "PARAGRAPH", id: `p${i}`, nodes: [{ type: "TEXT", id: "", nodes: [], textData: { text: p, decorations: [] } }], paragraphData: {} })),
    metadata: { version: 1 },
  };
}

/** Rich-content nodes → plain text, so a description can be edited in a text box. */
export function descriptionText(desc: any): string {
  const walk = (n: any): string => (n?.textData?.text ?? "") + (Array.isArray(n?.nodes) ? n.nodes.map(walk).join("") : "");
  return (Array.isArray(desc?.nodes) ? desc.nodes : []).map(walk).map((s: string) => s.trim()).filter(Boolean).join("\n\n");
}

const priceOf = (f: ProductForm) =>
  f.salePrice ? { actualPrice: { amount: f.salePrice }, compareAtPrice: { amount: f.price } } : { actualPrice: { amount: f.price } };
const inventoryOf = (f: ProductForm) => (f.stockMode === "quantity" ? { quantity: f.quantity ?? 0 } : { inStock: f.inStock });
const mediaOf = (f: ProductForm) => ({ itemsInfo: { items: f.images.map((i) => (i.id ? { _id: i.id } : { url: i.url })) } });

/** Body for productsV3.createProductWithInventory — one physical variant, no options. */
export function createPayload(f: ProductForm) {
  return {
    name: f.name,
    productType: "PHYSICAL",
    physicalProperties: {},
    visible: f.visible,
    ...(f.description.trim() ? { description: descriptionNodes(f.description) } : {}),
    ...(f.images.length ? { media: mediaOf(f) } : {}),
    ...(f.ribbon ? { ribbon: { name: f.ribbon } } : {}),
    variantsInfo: { variants: [{ visible: true, ...(f.sku ? { sku: f.sku } : {}), price: priceOf(f), inventoryItem: inventoryOf(f), physicalProperties: {} }] },
  };
}

/** What the editor can change on an existing product, and what must stay in the Wix dashboard. */
export function editability(current: any) {
  const variants = current?.variantsInfo?.variants ?? [];
  const simple = variants.length === 1 && !(current?.options?.length);
  return { simple, variantCount: variants.length };
}

/**
 * Body for productsV3.updateProductWithInventory. Only what changed is sent (partial update), with
 * the current revision. Price, SKU and stock are written only for single-variant products without
 * options — a product with variants keeps them, and they are edited in the Wix dashboard.
 */
export function updatePayload(f: ProductForm, current: any) {
  const out: Record<string, any> = { _id: current._id, revision: current.revision };
  if (f.name !== current.name) out.name = f.name;
  if (f.visible !== !!current.visible) out.visible = f.visible;
  if (f.description.trim() !== descriptionText(current.description).trim()) out.description = descriptionNodes(f.description);
  const curImages = (current.media?.itemsInfo?.items ?? []).map((i: any) => i._id ?? i.url).join("|");
  const nextImages = f.images.map((i) => i.id ?? i.url).join("|");
  if (curImages !== nextImages) out.media = mediaOf(f);
  if ((f.ribbon || "") !== (current.ribbon?.name || "")) out.ribbon = f.ribbon ? { name: f.ribbon } : null;
  const { simple } = editability(current);
  if (simple) {
    const v = current.variantsInfo.variants[0];
    out.variantsInfo = { variants: [{ _id: v._id, choices: [], visible: v.visible ?? true, ...(f.sku ? { sku: f.sku } : {}), price: priceOf(f), ...(f.stockChanged ? { inventoryItem: inventoryOf(f) } : {}) }] };
  }
  return out;
}

/** The product as the admin form shows it. */
export function toForm(p: any, extra: { featured?: boolean; order?: number | null; categoryId?: string } = {}) {
  const v = p?.variantsInfo?.variants?.[0];
  const actual = v?.price?.actualPrice?.amount ?? "";
  const compare = v?.price?.compareAtPrice?.amount ?? "";
  const onSale = compare && Number(compare) > Number(actual);
  return {
    id: p._id,
    slug: p.slug ?? "",
    revision: p.revision,
    name: p.name ?? "",
    description: descriptionText(p.description),
    images: (p.media?.itemsInfo?.items ?? []).map((i: any) => ({ id: i._id, url: i.url ?? i.image ?? "" })),
    categoryId: extra.categoryId ?? p.directCategoriesInfo?.categories?.[0]?._id ?? "",
    price: onSale ? compare : actual,
    salePrice: onSale ? actual : "",
    sku: v?.sku ?? "",
    stockMode: "status" as const,
    inStock: v?.inventoryStatus?.inStock !== false,
    quantity: null as number | null,
    ribbon: p.ribbon?.name ?? "",
    visible: !!p.visible,
    featured: !!extra.featured,
    order: extra.order ?? null,
    ...editability(p),
  };
}

/** Featured products first, then the display order, then the catalog's own order. */
export function arrangeProducts<T extends { id: string }>(list: T[], meta: { featured: string[]; order: Record<string, number> }): T[] {
  const idx = new Map(list.map((p, i) => [p.id, i]));
  const f = new Set(meta.featured ?? []);
  const o = meta.order ?? {};
  return [...list].sort((a, b) =>
    Number(f.has(b.id)) - Number(f.has(a.id)) ||
    (o[a.id] ?? Infinity) - (o[b.id] ?? Infinity) ||
    (idx.get(a.id)! - idx.get(b.id)!),
  );
}
