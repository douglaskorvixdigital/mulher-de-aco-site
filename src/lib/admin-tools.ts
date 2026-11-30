// Which editing buttons a staff member gets on a public page. Pure; the server half is
// src/pages/api/admin/tools.ts, which answers staff only. Public pages carry none of this: just an
// empty marker, and public paths (data-item) that are already in their own links.
export interface ToolAction { label: string; href: string }
export interface Tools { actions: ToolAction[]; edit: Record<string, string> }
export type Source = "stories" | "editions" | "events" | "podcasts" | "product" | "shop";

/** What a public page can show; empty = a page without editing tools. */
export function pageSources(path: string): Source[] {
  if (/^\/(subjects|stories)(\/|$)/.test(path)) return ["stories"];
  if (/^\/magazine(\/|$)/.test(path)) return ["editions"];
  if (/^\/events(\/|$)/.test(path)) return ["events", "podcasts"];
  if (/^\/products\/[^/]+$/.test(path)) return ["product"];
  if (path === "/shop") return ["shop"];
  return [];
}

const KIND: Record<string, { prefix: string; one: string; add: string }> = {
  stories: { prefix: "/stories/", one: "article", add: "Add new article" },
  editions: { prefix: "/magazine/", one: "edition", add: "Add new magazine" },
  events: { prefix: "/events/", one: "event", add: "Add new event" },
  podcasts: { prefix: "/events/podcast/", one: "episode", add: "Add new podcast" },
};

export function buildTools(path: string, items: Record<string, { _id: string; slug?: string }[]>, canPublish: boolean, productId?: string | null): Tools {
  const out: Tools = { actions: [], edit: {} };
  for (const src of pageSources(path)) {
    if (src === "product" || src === "shop") {
      if (!canPublish) continue; // products are for administrators
      if (src === "product" && productId) out.actions.push({ label: "Edit this product", href: `/admin/shop/${productId}` });
      out.actions.push({ label: "Add new product", href: "/admin/shop/new" });
      if (src === "shop") out.actions.push({ label: "Manage products", href: "/admin/shop" });
      continue;
    }
    const k = KIND[src];
    for (const i of items[src] ?? []) {
      if (!i.slug) continue;
      const href = `/admin/${src}/${i._id}`;
      if (k.prefix + i.slug === path) out.actions.unshift({ label: `Edit this ${k.one}`, href });
      else out.edit[k.prefix + i.slug] = href;
    }
    out.actions.push({ label: k.add, href: `/admin/${src}/new` });
  }
  return out;
}
