// Loads a SiteContent record for the admin editors: the working draft (or published, or defaults)
// and whether there are unpublished changes.
import { first } from "./cms";
import { DEFAULTS, type ContentKey } from "./content";

export async function loadForEdit(key: ContentKey) {
  const rec = await first("SiteContent", { key }).catch(() => null);
  const draft = { ...DEFAULTS[key], ...(rec?.published ?? {}), ...(rec?.draft ?? {}) };
  const hasUnpublished = !!rec?.draft && JSON.stringify(rec.draft) !== JSON.stringify(rec.published ?? null);
  return { draft, hasUnpublished };
}
