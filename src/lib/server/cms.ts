// Server-only access to the portal's Wix CMS collections.
//
// Why elevated: the editorial collections (Stories, SiteContent, PortalStaff, …) are created with
// ADMIN-only permissions so drafts can never be read by a visitor's token. Every read and write
// goes through this module, which wraps the @wix/data calls in auth.elevate() — that only works in
// backend code (Astro pages/endpoints rendered on the server), never in the browser.
// Public pages call the `published*` helpers in ../content.ts, which filter by status; admin
// endpoints call these functions only after ./staff.ts has checked the member's role.
// docs: https://dev.wix.com/docs/go-headless/authentication/admin/elevate-api-call-permissions-with-the-astro-integration
// docs: https://dev.wix.com/docs/api-reference/business-solutions/cms/skills/cms-data-items-crud
import { auth } from "@wix/essentials";
import { items } from "@wix/data";
import { HttpError } from "../http-error";
export { HttpError } from "../http-error";
export { iso } from "../live";

export type Item = Record<string, any> & { _id: string };
export interface Query {
  filter?: Record<string, any>;
  sort?: { fieldName: string; order: "ASC" | "DESC" }[];
  limit?: number;
  offset?: number;
}

const q = auth.elevate(items.query as any) as (c: string, r: any) => Promise<{ items: Item[]; pagingMetadata?: { total?: number; count?: number } }>;
const ins = auth.elevate(items.insert as any) as (c: string, d: any) => Promise<Item>;
const getOne = auth.elevate(items.get as any) as (c: string, id: string) => Promise<Item | null>;
const upd = auth.elevate(items.update as any) as (c: string, d: any) => Promise<Item>;
const rem = auth.elevate(items.remove as any) as (c: string, id: string) => Promise<Item | null>;
const cnt = auth.elevate(items.count as any) as any;

export async function query(collection: string, { filter, sort, limit = 50, offset = 0 }: Query = {}) {
  const res = await q(collection, {
    ...(filter && Object.keys(filter).length ? { filter } : {}),
    ...(sort?.length ? { sort } : {}),
    paging: { limit, offset },
  });
  return { items: res.items ?? [], total: res.pagingMetadata?.total ?? null };
}

export async function first(collection: string, filter: Record<string, any>): Promise<Item | null> {
  const { items } = await query(collection, { filter, limit: 1 });
  return items[0] ?? null;
}

export async function get(collection: string, id: string): Promise<Item | null> {
  try {
    return await getOne(collection, id);
  } catch {
    return null;
  }
}

export async function insert(collection: string, data: Record<string, any>): Promise<Item> {
  return ins(collection, data);
}

/** Merge `changes` into the stored item and write it back (Wix update replaces the whole item). */
export async function update(collection: string, id: string, changes: Record<string, any>): Promise<Item> {
  const current = await getOne(collection, id);
  if (!current) throw new HttpError(404, "Item not found.");
  const next: Record<string, any> = { ...current, ...changes, _id: id };
  for (const k of ["_createdDate", "_updatedDate", "_owner"]) delete next[k];
  return upd(collection, next);
}

export async function remove(collection: string, id: string) {
  return rem(collection, id);
}

export async function count(collection: string, filter?: Record<string, any>): Promise<number> {
  try {
    // count(dataCollectionId, { filter }) → number (wix-data-items-sdk universal typings)
    return Number(await cnt(collection, filter && Object.keys(filter).length ? { filter } : {})) || 0;
  } catch {
    const { items, total } = await query(collection, { filter, limit: 100 });
    return total ?? items.length;
  }
}


