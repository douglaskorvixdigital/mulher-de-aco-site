// The editing buttons for one public page — answered to signed-in staff only (401 otherwise,
// no-store). Every href it returns is an /admin page that checks the role again.
import type { APIRoute } from "astro";
import { handle } from "../../../lib/server/admin";
import { can } from "../../../lib/server/staff";
import { query } from "../../../lib/server/cms";
import { getProductBySlugAsStaff } from "../../../lib/server/products";
import { MODULES } from "../../../lib/modules";
import { buildTools, pageSources } from "../../../lib/admin-tools";

export const GET: APIRoute = async ({ request, url }) =>
  handle(request, url, "view", async (staff) => {
    const raw = (url.searchParams.get("path") ?? "").slice(0, 200);
    const path = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;
    const canPublish = can(staff, "publish");
    const items: Record<string, any[]> = {};
    let productId: string | null = null;
    for (const src of pageSources(path)) {
      if (src === "shop") continue;
      if (src === "product") {
        if (canPublish) productId = (await getProductBySlugAsStaff(path.split("/").pop()!, []))?._id ?? null;
      } else items[src] = await query(MODULES[src].collection, { limit: 100 }).then((r) => r.items, () => []);
    }
    return { name: staff.name, ...buildTools(path, items, canPublish, productId) };
  });
