// Public content, read on the server. Only what is published (or scheduled and due) ever leaves
// this module; staff can ask for drafts with `preview`, which callers grant only after getStaff().
import { first, query, iso, type Item } from "./cms";
import { isLive, publicView, arrange } from "../live";
export { isLive } from "../live";


async function live(collection: string, dateKey?: string, sort?: { fieldName: string; order: "ASC" | "DESC" }[]) {
  // Items without a status (created before the workflow) can't be matched by a WQL filter, so read
  // the collection (editorial collections are small) and decide liveness here.
  const { items } = await query(collection, { sort, limit: 100 });
  return items.filter((i) => isLive(i, dateKey)).map((i) => publicView(collection, i));
}

const byDate = (key: string, dir: 1 | -1) => (a: Item, b: Item) => dir * ((Date.parse(iso(a[key]) ?? "") || 0) - (Date.parse(iso(b[key]) ?? "") || 0));

// ── Stories ───────────────────────────────────────────────────────────────────────────────
export async function liveStories() {
  return arrange(await live("Stories", "publishAt"), "publishAt");
}
export async function storyBySlug(slug: string, preview = false) {
  const s = await first("Stories", { slug });
  if (!s) return null;
  return preview || isLive(s) ? s : null;
}
export async function categories() {
  const { items } = await query("EditorialCategories", { sort: [{ fieldName: "order", order: "ASC" }], limit: 100 });
  return items.filter((c) => c.active !== false);
}

// ── Magazine, events, people, partners ────────────────────────────────────────────────────
export async function liveEditions() {
  return arrange(await live("Editions", "publishDate"), "publishDate");
}
export async function liveEvents() {
  const all = await live("Events", "startDate");
  const today = new Date(new Date().toDateString()).getTime();
  const end = (e: Item) => Date.parse(iso(e.endDate) ?? iso(e.startDate) ?? "") || 0;
  return {
    upcoming: arrange(all.filter((e) => end(e) >= today), "startDate", 1),
    past: all.filter((e) => end(e) < today).sort(byDate("startDate", -1)),
  };
}
/** Podcast episodes. The Podcasts collection is new: until it exists on the site the section is
 *  simply empty (the read fails and is treated as "no episodes"), never an error page. */
export async function livePodcasts() {
  try {
    return arrange(await live("Podcasts", "publishAt"), "publishAt");
  } catch {
    return [];
  }
}
export async function liveWomen() {
  return (await live("WomenOfSteel", "publishDate")).filter((w) => w.approvedByProfile !== false || !w.status).sort(byDate("publishDate", -1));
}
export async function livePartners() {
  return (await live("Partners")).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}
export async function bySlug(collection: string, slug: string, dateKey: string, preview = false) {
  const item = await first(collection, { slug });
  if (!item) return null;
  return preview || isLive(item, dateKey) ? publicView(collection, item) : null;
}

// ── Editable site content (Home, settings, institutional pages) ──────────────────────────
export const DEFAULTS = {
  settings: {
    brandStatement: "An international magazine made by and about women who rebuilt their lives across borders.",
    tagline: "The Woman of Steel · Beyond Borders, Beyond Limits",
    editorialEmail: "editorial@amulherdeaco.com",
    generalEmail: "amulherdeaco@gmail.com",
    phone: "+1 203-297-5498",
    social: [] as { label: string; url: string }[],
    newsletterTitle: "Letters from A Mulher de Aço",
    newsletterText: "New stories, editions and events, sent when there is something worth reading.",
    seoDescription: "A Mulher de Aço — The Woman of Steel: an international magazine made by and about women who rebuilt their lives across borders.",
  },
  home: {
    heroKicker: "International magazine",
    heroTitle: "A Mulher de Aço",
    heroSubtitle: "The Woman of Steel · Beyond Borders, Beyond Limits",
    heroText: "A magazine made by and about women who rebuilt their lives on the other side of the border.",
    heroPrimaryLabel: "Read Edition 01",
    heroPrimaryHref: "/magazine",
    heroSecondaryLabel: "Advertise with us",
    heroSecondaryHref: "/partnerships",
    missionLine: "Born from one woman's story, it exists to give visibility to the stories of many women.",
    featuredStorySlug: "",
    featuredEditionSlug: "",
    sections: [
      { id: "edition", visible: true },
      { id: "stories", visible: true },
      { id: "women", visible: true },
      { id: "events", visible: true },
      { id: "participate", visible: true },
      { id: "partners", visible: true },
      { id: "shop", visible: true },
      { id: "newsletter", visible: true },
    ],
  },
  about: {
    title: "About A Mulher de Aço",
    intro: "A Mulher de Aço — The Woman of Steel is an international magazine made by and about women who rebuilt their lives across borders.",
    body: "The magazine comes first: quarterly editions, bilingual and international, built from the lived experience of migration.\nAround it, the portal gathers reporting, profiles of Women of Steel, events and a community of readers who recognise themselves in these stories.\nIt was born from one woman's story, and exists to give visibility to the stories of many women.",
  },
  mission: {
    title: "Mission & Vision",
    mission: "To give visibility to the stories of women who rebuilt their lives across borders — in their own words, with care and with their approval.",
    vision: "",
    values: [] as string[],
    commitments: "Nothing about a woman we portray is published without her approval.",
  },
  founder: {
    title: "Maria Barile",
    role: "Founder, A Mulher de Aço — The Woman of Steel",
    intro: "Maria Barile is the founder of A Mulher de Aço — The Woman of Steel.",
    body: "",
    portrait: "",
    storySeries: "A Story That Connects With Yours",
  },
  // Legal pages describe what this site actually does. Review them with counsel before launch.
  privacy: {
    title: "Privacy notice",
    updated: "",
    body: `This notice explains what information A Mulher de Aço collects through this website and how it is used.
## What we collect
When you fill in a form (contact, share your story, nominate a woman, partnership inquiry) we receive the information you type into it, such as your name, email address and message.
When you subscribe to our letters we keep your email address, the name you give us (optional), the date and the consent you gave.
When you buy from the shop, your order is processed by Wix Stores and Wix Payments.
## How we use it
Only to answer you, to consider your story or nomination for publication, to send the letters you asked for, and to fulfil your orders. Nothing about a person is published without her approval.
## Who processes it
The A Mulher de Aço TV page connects to YouTube (Google) to play live broadcasts. This website runs on Wix. Form submissions, subscriptions and orders are stored in the site's Wix account and are visible only to the magazine's editorial team.
## Your choices
You can ask us to see, correct or delete your information, or unsubscribe at any time, by writing to the editorial email listed on our contact page.`,
  },
  terms: {
    title: "Terms of use",
    updated: "",
    body: `By using this website you agree to these terms.
## Content
The stories, photographs and editions published here belong to A Mulher de Aço or to their authors, and may not be reproduced without permission.
## What you send us
When you send us a story or a nomination you confirm that you have the right to share it. We may contact you about it; we never publish it without approval.
## Shop
Purchases are processed through Wix Stores; prices, availability and delivery are shown at checkout.`,
  },
  cookies: {
    title: "Cookies",
    updated: "",
    body: `This website uses only the cookies it needs to work.
## Essential cookies
Wix, the platform that runs this site, sets cookies that keep your session, your shopping cart and, if you sign in, your account. Without them the shop and forms would not work.
## Live broadcasts
The A Mulher de Aço TV page plays our live broadcasts with YouTube's player in its privacy-enhanced mode. When you open that page your browser connects to YouTube (Google), which may store information on your device if you play the broadcast.
## No advertising or analytics cookies
We do not use advertising cookies. If we add audience measurement in the future, we will update this page and ask for your consent where required.`,
  },
};
export type ContentKey = keyof typeof DEFAULTS;

/** Published version merged over defaults; `draft` returns the working copy for staff previews. */
export async function siteContent<K extends ContentKey>(key: K, mode: "published" | "draft" = "published"): Promise<(typeof DEFAULTS)[K]> {
  try {
    const rec = await first("SiteContent", { key });
    const stored = (mode === "draft" ? rec?.draft ?? rec?.published : rec?.published) ?? {};
    return { ...DEFAULTS[key], ...stored } as any;
  } catch {
    return DEFAULTS[key];
  }
}
