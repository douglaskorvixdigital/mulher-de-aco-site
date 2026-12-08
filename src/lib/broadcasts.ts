// A Mulher de Aço TV: every broadcast the page shows, from any platform, in one list. The YouTube channel's own live
// is detected in the browser (see ./youtube); a broadcast listed here is live while `live: true` is set on it, and a
// replay otherwise. Titles describe what each recording shows.
export type Platform = "facebook" | "youtube";
export type Broadcast = {
  platform: Platform;
  id: string; // the platform's video id
  url?: string; // the video's own page, when it is not under the default account (atletamoraes on Facebook)
  title: string;
  summary: string;
  startedAt: string; // ISO date the broadcast went on air
  duration?: string;
  shape: "portrait" | "landscape";
  event?: string;
  reporter?: string;
  live?: boolean; // on air right now: set while it lasts, remove when it ends
  embeddable?: boolean; // false when the platform refuses to play it inside the site
  thumb?: string; // still image for the replay card; Facebook: public/images/tv/<id>.webp, YouTube: its own thumbnail
};

export const PLATFORM_NAME: Record<Platform, string> = { facebook: "Facebook", youtube: "YouTube" };

const MILLA = { event: "La Milla Llanera at Candelaria Arena", reporter: "Maria Lucia Vieira" };

export const BROADCASTS: Broadcast[] = [
  { platform: "facebook", id: "2400006147418402", ...MILLA, startedAt: "2026-12-06T22:34:10Z", duration: "1:58", shape: "landscape", title: "The ceremony opens under the flags", summary: "Speeches from the stage at Candelaria Arena, with guests seated and the athletes listening from the field." },
  { platform: "facebook", id: "2383414649089638", ...MILLA, startedAt: "2026-12-06T22:36:54Z", duration: "7:37", shape: "portrait", title: "The night at Candelaria Arena, seen from the field", summary: "A wide view of the stage, the flags of the nations taking part and the giant screen." },
  { platform: "facebook", id: "1936052881093408", ...MILLA, startedAt: "2026-12-06T22:44:49Z", duration: "2:27", shape: "portrait", title: "A tribute on stage", summary: "A commemorative plaque is presented in front of the organizers and guests." },
  { platform: "facebook", id: "2050244242307045", ...MILLA, startedAt: "2026-12-06T23:07:03Z", duration: "1:04", shape: "landscape", title: "The women's finalists are called to the stage", summary: "The athletes rise from the audience and walk up to the podium." },
  { platform: "facebook", id: "1159847066457420", ...MILLA, startedAt: "2026-12-06T23:08:34Z", duration: "2:18", shape: "portrait", title: "Women's podium: medals for the top three", summary: "The three fastest women receive their medals on the La Milla Llanera podium." },
  { platform: "facebook", id: "5325647370996201", ...MILLA, startedAt: "2026-12-06T23:12:41Z", duration: "2:56", shape: "landscape", title: "Men's podium: the winner takes the microphone", summary: "The men's champion speaks from the top of the podium before the medals are handed out." },
  { platform: "facebook", id: "1807081247035052", ...MILLA, startedAt: "2026-12-06T23:16:07Z", duration: "0:37", shape: "landscape", title: "An athlete's walk to the stage", summary: "Under the Christmas lights, an athlete crosses the field toward the stage." },
  { platform: "facebook", id: "1704536414390601", ...MILLA, startedAt: "2026-12-06T23:19:52Z", duration: "7:51", shape: "landscape", title: "All the athletes together on stage", summary: "The night closes with the athletes gathered on stage beneath the flags." },
  { platform: "facebook", id: "1148237991410944", ...MILLA, startedAt: "2026-12-07T00:18:22Z", duration: "1:41", shape: "landscape", title: "Fireworks and Santa's sleigh light up the night", summary: "Fireworks over the field as Santa's sleigh arrives at the celebration." },
  { platform: "facebook", id: "1376845211082921", ...MILLA, startedAt: "2026-12-07T19:28:43Z", duration: "1:55", shape: "portrait", title: "On the way home: a message from the plane", summary: "Maria Lucia Vieira shares her impressions of the event on the flight back." },
];

/** Live broadcasts first, then replays from the most recent to the oldest. */
export function orderBroadcasts(list: readonly Broadcast[]): Broadcast[] {
  const t = (b: Broadcast) => Date.parse(b.startedAt) || 0;
  return [...list].sort((a, b) => Number(!!b.live) - Number(!!a.live) || t(b) - t(a));
}

export const watchUrl = (b: Broadcast) =>
  b.url ?? (b.platform === "facebook" ? `https://www.facebook.com/atletamoraes/videos/${b.id}/` : `https://www.youtube.com/watch?v=${b.id}`);

export const embedUrl = (b: Broadcast) =>
  b.platform === "facebook"
    ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(watchUrl(b))}&show_text=false&width=${b.shape === "portrait" ? 360 : 560}`
    : `https://www.youtube-nocookie.com/embed/${b.id}?playsinline=1`;

/** The card's still: the entry's own, YouTube's thumbnail, or a frame saved in public/images/tv/<id>.webp. */
export const thumbUrl = (b: Broadcast) =>
  b.thumb ?? (b.platform === "youtube" ? `https://i.ytimg.com/vi/${b.id}/hqdefault.jpg` : `/images/tv/${b.id}.webp`);
