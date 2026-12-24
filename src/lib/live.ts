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

/** Display order chosen in the admin first (lower first), then the rest by date (newest first, or
 *  oldest first with dir 1 — upcoming events). Returns a new array. */
export function arrange<T extends Item>(list: T[], dateKey?: string, dir: 1 | -1 = -1): T[] {
  const ord = (i: Item) => (typeof i.order === "number" && Number.isFinite(i.order) ? i.order : null);
  const at = (i: Item) => (dateKey ? Date.parse(iso(i[dateKey]) ?? "") || 0 : 0);
  return [...list].sort((a, b) => {
    const oa = ord(a), ob = ord(b);
    if (oa != null && ob != null && oa !== ob) return oa - ob;
    if (oa != null && ob == null) return -1;
    if (oa == null && ob != null) return 1;
    return dir * (at(a) - at(b));
  });
}

/** "Label | https://…" lines → links; anything that is not an https link is dropped. */
export function labelledLinks(v: any): { label: string; url: string }[] {
  const rows = Array.isArray(v) ? v : String(v ?? "").split("\n");
  return rows
    .map((r: any) => String(r ?? "").trim())
    .filter(Boolean)
    .map((r: string) => {
      const [a, b] = r.includes("|") ? r.split("|").map((s) => s.trim()) : ["", r];
      return { label: a || (URL.canParse(b) ? new URL(b).hostname.replace(/^www\./, "") : ""), url: b };
    })
    .filter((l) => /^https:\/\//i.test(l.url) && l.label);
}

/** A YouTube watch/share link → its privacy-enhanced embed URL; null for anything else. */
export function youtubeEmbed(url: any): string | null {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const u = new URL(url);
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  let id = "";
  if (host === "youtu.be") id = u.pathname.slice(1);
  else if (host === "youtube.com") id = u.searchParams.get("v") || (u.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/)?.[2] ?? "");
  return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/** Only https links are ever rendered from content fields (no javascript:, data: or plain http). */
export const isHttps = (v: any): v is string => typeof v === "string" && v.startsWith("https://") && URL.canParse(v);

/** in-person | online | hybrid — events saved before "format" existed carry the old isOnline tick. */
export const eventFormat = (e: Item): "in-person" | "online" | "hybrid" =>
  e.format === "online" || e.format === "hybrid" || e.format === "in-person" ? e.format : e.isOnline ? "online" : "in-person";
/** Structured data for who runs the event. The magazine also lists events it does not organise, so
 *  an event without a named organiser declares none — never the magazine by default. */
export const eventOrganizer = (e: Item): { organizer?: { "@type": "Organization"; name: string } } => {
  const name = typeof e.organizer === "string" ? e.organizer.trim() : "";
  return name ? { organizer: { "@type": "Organization", name } } : {};
};
export const EVENT_CATEGORY: Record<string, string> = { launch: "Launch", conversation: "Conversation", gathering: "Gathering", workshop: "Workshop", award: "Award", other: "" };

/** The episode's playable audio: the uploaded file, else the external link (https only). */
export const podcastAudio = (p: Item): string | null => (isHttps(p.audioFile) ? p.audioFile : isHttps(p.audioUrl) ? p.audioUrl : null);

/** Listening/viewing links in a fixed order: Spotify, Apple Podcasts, YouTube, then the others. */
export function podcastLinks(p: Item): { label: string; url: string }[] {
  const fixed = [
    { label: "Spotify", url: p.spotifyUrl },
    { label: "Apple Podcasts", url: p.appleUrl },
    { label: "YouTube", url: p.youtubeUrl },
  ].filter((l) => isHttps(l.url)) as { label: string; url: string }[];
  return [...fixed, ...labelledLinks(p.otherLinks)];
}

/** "26 November 2026" in the item's time zone; an unknown zone falls back to UTC. */
export function dateLabel(v: any, timeZone?: string, withTime = false): string {
  const d = iso(v);
  if (!d) return "";
  const o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) };
  try {
    return new Intl.DateTimeFormat("en-GB", { ...o, timeZone: timeZone || "UTC" }).format(new Date(d));
  } catch {
    return new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(new Date(d));
  }
}
