// The server's clock, for pages that were restored from a cache or opened on a device whose clock is off.
import type { APIRoute } from "astro";
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ now: Date.now() }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
