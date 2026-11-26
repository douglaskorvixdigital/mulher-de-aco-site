// Test double for @wix/data: an in-memory CMS. It mirrors the calls src/lib/server/cms.ts makes, so
// the admin endpoints run end to end — it does NOT prove the real Wix SDK accepts those calls.
export const db: Record<string, any[]> = {};
let seq = 0;
const match = (i: any, f: any) => Object.entries(f ?? {}).every(([k, v]) => i[k] === v);
const copy = <T>(x: T): T => (x == null ? x : JSON.parse(JSON.stringify(x)));
export function reset(seed: Record<string, any[]> = {}) {
  for (const k of Object.keys(db)) delete db[k];
  for (const [k, v] of Object.entries(seed)) db[k] = copy(v);
}
export const items = {
  async query(c: string, r: any) {
    const all = (db[c] ?? []).filter((i) => match(i, r?.filter));
    const off = r?.paging?.offset ?? 0, lim = r?.paging?.limit ?? 50;
    return { items: copy(all.slice(off, off + lim)), pagingMetadata: { total: all.length } };
  },
  async insert(c: string, d: any) {
    const it = { ...copy(d), _id: `id-${++seq}`, _createdDate: new Date().toISOString() };
    (db[c] ??= []).push(it);
    return copy(it);
  },
  async get(c: string, id: string) {
    return copy((db[c] ?? []).find((i) => i._id === id) ?? null);
  },
  async update(c: string, d: any) {
    const arr = db[c] ?? [];
    const i = arr.findIndex((x) => x._id === d._id);
    if (i < 0) throw new Error("not found");
    arr[i] = copy(d);
    return copy(d);
  },
  async remove(c: string, id: string) {
    const arr = db[c] ?? [];
    const i = arr.findIndex((x) => x._id === id);
    return i < 0 ? null : arr.splice(i, 1)[0];
  },
  async count(c: string, o: any) {
    return (db[c] ?? []).filter((i) => match(i, o?.filter)).length;
  },
};
