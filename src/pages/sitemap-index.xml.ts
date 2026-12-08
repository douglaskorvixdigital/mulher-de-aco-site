// sitemap-index.xml — every public page plus every published article, edition, event, podcast episode and profile.
// Drafts, previews and the admin are never listed. Wix reserves /sitemap.xml (its own index, which
// cannot see these CMS pages), so this lives at /sitemap-index.xml: submit it in Search Console.
// docs: https://dev.wix.com/docs/go-headless/wix-managed-headless/full-integration-astro/feature-guides/seo/about-sitemaps-in-the-astro-integration
import type { APIRoute } from "astro";
import { liveStories, liveEditions, liveEvents, liveWomen, livePodcasts } from "../lib/server/content";
import { iso } from "../lib/server/cms";

const STATIC = ["/", "/tv", "/tv/replays", "/subjects", "/stories", "/magazine", "/women-of-steel", "/events", "/partnerships", "/about", "/mission-vision", "/about-the-founder", "/contact", "/share-your-story", "/shop", "/privacy", "/terms", "/cookies"];

export const GET: APIRoute = async ({ request, url }) => {
  const fwd = request.headers.get("x-wix-forwarded-url");
  const origin = fwd && URL.canParse(fwd) ? new URL(fwd).origin.replace(/^http:/, "https:") : url.origin;
  const safe = async <T,>(p: Promise<T>, f: T) => { try { return await p; } catch { return f; } };
  const [stories, editions, events, women, podcasts] = await Promise.all([safe(liveStories(), []), safe(liveEditions(), []), safe(liveEvents(), { upcoming: [], past: [] }), safe(liveWomen(), []), safe(livePodcasts(), [])]);
  const entries: { loc: string; lastmod?: string | null }[] = [
    ...STATIC.map((p) => ({ loc: origin + p })),
    ...stories.map((s) => ({ loc: `${origin}/stories/${s.slug}`, lastmod: iso(s._updatedDate) })),
    ...editions.map((e) => ({ loc: `${origin}/magazine/${e.slug}`, lastmod: iso(e._updatedDate) })),
    ...[...events.upcoming, ...events.past].map((e) => ({ loc: `${origin}/events/${e.slug}`, lastmod: iso(e._updatedDate) })),
    ...podcasts.map((p) => ({ loc: `${origin}/events/podcast/${p.slug}`, lastmod: iso(p._updatedDate) })),
    ...women.map((w) => ({ loc: `${origin}/women-of-steel/${w.slug}`, lastmod: iso(w._updatedDate) })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map((e) => `  <url><loc>${e.loc.replace(/&/g, "&amp;")}</loc>${e.lastmod ? `<lastmod>${e.lastmod.slice(0, 10)}</lastmod>` : ""}</url>`)
    .join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
};
