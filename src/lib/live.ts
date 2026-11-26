// Pure publication rules, shared by the server and the unit tests.
type Item = Record<string, any>;

/** Wix returns DATETIME fields as Date objects or `{ $date }` — normalise to an ISO string or null. */
export function iso(v: any): string | null {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") return v;
  if (typeof v === "object" && v.$date) return String(v.$date);
  return null;
}

const now = () => Date.now();
const isPlaceholder = (i: Item) => /\[placeholder\]/i.test(String(i.title ?? i.name ?? ""));

/** Published, or scheduled with a publication date that has arrived. Items created before the
 *  workflow existed have no status: they count as published unless they are seed placeholders. */
export function isLive(i: Item, dateKey = "publishAt"): boolean {
  if (isPlaceholder(i)) return false;
  const s = i.status;
  if (!s) return true;
  if (s === "published") return true;
  if (s === "scheduled") {
    const at = Date.parse(iso(i[dateKey]) ?? "");
    return Number.isFinite(at) && at <= now();
  }
  return false;
}

/** Fields that stay with the team: the full magazine (flipbook / PDF) is sold, never linked publicly. */
export const INTERNAL_FIELDS: Record<string, readonly string[]> = { Editions: ["flipbookUrl", "pdfUrl", "externalUrl"] };

/** A copy of the item without its internal fields — what public pages are allowed to see. */
export function publicView<T extends Item>(collection: string, item: T): T {
  const hide = INTERNAL_FIELDS[collection];
  if (!hide) return item;
  const out: Item = { ...item };
  for (const k of hide) delete out[k];
  return out as T;
}
