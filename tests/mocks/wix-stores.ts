// Test double for @wix/stores (Catalog V3 products): an in-memory catalog with revisions, mirroring
// the calls src/lib/server/products.ts makes. It proves the server's rules and the payloads it
// sends — NOT that the real Wix Stores API accepts them; that needs a staff member on a preview.
export const catalog: Record<string, any> = {};
export const calls: any[] = [];
let seq = 0;
const copy = <T>(x: T): T => (x == null ? x : JSON.parse(JSON.stringify(x)));
export function resetCatalog(seed: any[] = []) {
  for (const k of Object.keys(catalog)) delete catalog[k];
  calls.length = 0;
  for (const p of seed) catalog[p._id] = copy(p);
}
const withIds = (p: any) => ({
  ...p,
  slug: p.slug ?? String(p.name ?? "product").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  variantsInfo: p.variantsInfo ? { variants: p.variantsInfo.variants.map((v: any, i: number) => ({ _id: v._id ?? `v-${seq}-${i}`, ...v })) } : undefined,
});
export const productsV3 = {
  async getProduct(id: string) { calls.push(["get", id]); if (!catalog[id]) throw new Error("NOT_FOUND"); return copy(catalog[id]); },
  async getProductBySlug(slug: string) { const p = Object.values(catalog).find((x: any) => x.slug === slug); return { product: p ? copy(p) : null }; },
  queryProducts() {
    const b: any = { descending: () => b, ascending: () => b, limit: () => b, async find() { return { items: copy(Object.values(catalog)) }; } };
    return b;
  },
  async createProductWithInventory(p: any) {
    calls.push(["create", copy(p)]);
    const id = `prod-${++seq}`;
    catalog[id] = withIds({ ...copy(p), _id: id, revision: "1" });
    return { product: copy(catalog[id]) };
  },
  async updateProductWithInventory(id: string, p: any) {
    calls.push(["update", id, copy(p)]);
    const cur = catalog[id];
    if (!cur) throw new Error("NOT_FOUND");
    if (String(p.revision) !== String(cur.revision)) throw new Error("REVISION_MISMATCH");
    const { revision, _id, ...changes } = copy(p);
    catalog[id] = withIds({ ...cur, ...changes, revision: String(Number(cur.revision) + 1) });
    return { product: copy(catalog[id]) };
  },
  async deleteProduct(id: string) { calls.push(["delete", id]); delete catalog[id]; },
};
