// Seasonal campaigns: one place for what runs and when. The period is written as wall-clock time in
// an explicit time zone, `end` is the first moment the campaign is OFF. The server renders a campaign
// only inside its period and the browser removes it at the end (src/scripts/season.ts), so nothing
// has to be published to switch one off. To reuse: add an entry here and a card component.
export interface Season {
  id: string;
  /** The hash that opens the card, e.g. /#christmas */
  hash: string;
  timeZone: string;
  start: string;
  end: string;
}

export const SEASONS = [
  { id: "christmas-2026", hash: "christmas", timeZone: "America/Sao_Paulo", start: "2026-12-24T00:00:00", end: "2026-12-26T00:00:00" },
] as const satisfies readonly Season[];

/** The instant (epoch ms) at which clocks in `timeZone` show `wall` (YYYY-MM-DDTHH:mm:ss). */
export function zonedTime(wall: string, timeZone: string): number {
  const asUtc = Date.parse(wall + "Z");
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const offset = (ms: number) => {
    const p = Object.fromEntries(fmt.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  // twice, so a clock change between the guess and the answer is accounted for
  return asUtc - offset(asUtc - offset(asUtc));
}

export function activeSeason(now: number, seasons: readonly Season[] = SEASONS) {
  for (const s of seasons) {
    const endsAt = zonedTime(s.end, s.timeZone);
    if (now >= zonedTime(s.start, s.timeZone) && now < endsAt) return { ...s, endsAt };
  }
  return null;
}

export interface Greeting { to: string; from: string; lang: string }
const name = (v: string | null) => (v ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, 40).trim();

/** Names travel in the hash, which browsers never send to a server. */
export function seasonLink(origin: string, hash: string, g: Partial<Greeting> = {}): string {
  const p = new URLSearchParams();
  if (g.lang && g.lang !== "en") p.set("lang", g.lang);
  if (name(g.to ?? "")) p.set("to", name(g.to!));
  if (name(g.from ?? "")) p.set("from", name(g.from!));
  const q = p.toString();
  return `${origin}/#${hash}${q ? "?" + q : ""}`;
}

export function readSeasonHash(locationHash: string, hash: string): Greeting | null {
  const [head, query = ""] = locationHash.replace(/^#/, "").split("?");
  if (head !== hash) return null;
  const p = new URLSearchParams(query);
  return { to: name(p.get("to")), from: name(p.get("from")), lang: p.get("lang") ?? "" };
}
