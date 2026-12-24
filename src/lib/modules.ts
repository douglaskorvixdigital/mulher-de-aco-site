// The editorial modules the admin manages, described once and shared by the admin UI (which
// renders a module-specific form from it) and the /api/admin endpoints (which accept only these
// fields and validate them). Adding a field here makes it editable everywhere.
export type FieldType = "text" | "textarea" | "slug" | "blocks" | "image" | "images" | "media" | "date" | "datetime" | "time" | "url" | "boolean" | "select" | "number" | "list" | "email";

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  /** Grouped on the right column of the editor (metadata), otherwise main column. */
  side?: boolean;
  max?: number;
  /** For "media" fields: which uploads the picker offers. */
  accept?: "audio";
}

export interface Module {
  id: string;
  collection: string;
  title: string;
  singular: string;
  publicPath: string; // public URL prefix, e.g. /stories
  /** The public page that lists this module (where its "Add new" button lives). */
  listPath?: string;
  titleField: string;
  dateField?: string;
  fields: Field[];
}

export const STATUSES = ["draft", "pending", "scheduled", "published", "unpublished", "archived"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  draft: "Draft",
  pending: "Pending approval",
  scheduled: "Scheduled",
  published: "Published",
  unpublished: "Unpublished",
  archived: "Archived",
};

/** Workflow actions → resulting status. Who may perform each is enforced in staff.ts (CAN). */
export const TRANSITIONS = {
  submit: { to: "pending", from: ["draft", "unpublished"] },
  return: { to: "draft", from: ["pending"] }, // sent back to the editor for changes
  publish: { to: "published", from: ["draft", "pending", "scheduled", "unpublished", "archived"] },
  schedule: { to: "scheduled", from: ["draft", "pending", "unpublished"] },
  unpublish: { to: "unpublished", from: ["published", "scheduled"] },
  archive: { to: "archived", from: ["draft", "pending", "unpublished", "published", "scheduled"] },
  restore: { to: "draft", from: ["archived"] },
} as const;
export type Transition = keyof typeof TRANSITIONS;

const SEO: Field[] = [
  { key: "seoTitle", label: "SEO title", type: "text", side: true, max: 70, help: "Shown in search results. Leave empty to use the title." },
  { key: "seoDescription", label: "SEO description", type: "textarea", side: true, max: 160, help: "One or two sentences taken from the content itself." },
];

const ORDER: Field = { key: "order", label: "Display order", type: "number", side: true, help: "Lower numbers appear first. Leave empty to sort by date." };
const ZONES = ["", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Sao_Paulo", "Europe/Lisbon", "Europe/London", "Europe/Rome", "Europe/Paris", "UTC"].map((z) => ({ value: z, label: z || "—" }));

/** Where a cover is cropped around; the positions are in cover.ts. */
export const COVER_FOCUS = [
  { value: "", label: "Centre" },
  { value: "top", label: "Top (faces near the top)" },
  { value: "upper", label: "Upper part" },
  { value: "bottom", label: "Lower part" },
];

export const KINDS = [
  { value: "article", label: "Article" },
  { value: "reportage", label: "Reportage" },
  { value: "interview", label: "Interview" },
  { value: "personal-essay", label: "Personal essay" },
  { value: "profile", label: "Profile" },
];

export const MODULES: Record<string, Module> = {
  stories: {
    id: "stories",
    collection: "Stories",
    title: "Articles",
    singular: "article",
    publicPath: "/stories",
    listPath: "/subjects",
    titleField: "title",
    dateField: "publishAt",
    fields: [
      { key: "title", label: "Title", type: "text", required: true, max: 140 },
      { key: "subtitle", label: "Subtitle", type: "textarea", max: 280, help: "Optional. Only if the author or editor wrote one." },
      { key: "excerpt", label: "Introduction / excerpt", type: "textarea", max: 320, help: "Shown on cards, and in search results when there is no SEO description." },
      { key: "body", label: "Article", type: "blocks", required: true },
      { key: "gallery", label: "Additional images", type: "images", help: "Shown as a gallery at the end of the article." },
      { key: "originalTitle", label: "Original-language title", type: "text", help: "When the story was written in another language (for example Portuguese)." },
      { key: "originalBody", label: "Original-language text", type: "blocks" },
      { key: "sources", label: "Sources", type: "textarea", help: "One per line. Links are allowed." },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "kind", label: "Format", type: "select", side: true, options: KINDS },
      { key: "category", label: "Subject (category)", type: "select", side: true, options: [] /* filled from EditorialCategories */, help: "Decides the page: Founder's Journey and Life Stories appear in Stories; every other subject appears in Subjects." },
      { key: "tags", label: "Tags", type: "list", side: true, help: "One per line." },
      { key: "byline", label: "Author (byline)", type: "text", side: true, required: true },
      { key: "series", label: "Series", type: "text", side: true },
      { key: "seriesPart", label: "Part", type: "number", side: true },
      { key: "language", label: "Language", type: "select", side: true, options: [{ value: "en", label: "English" }, { value: "pt-BR", label: "Português" }, { value: "es", label: "Español" }] },
      { key: "originalLanguage", label: "Original language", type: "select", side: true, options: [{ value: "", label: "—" }, { value: "pt-BR", label: "Português" }, { value: "es", label: "Español" }, { value: "en", label: "English" }] },
      { key: "cover", label: "Cover image", type: "image", side: true },
      { key: "coverFocus", label: "Cover crop", type: "select", side: true, options: COVER_FOCUS, help: "Which part of the photo must stay visible when it is cropped." },
      { key: "coverAlt", label: "Cover alt text", type: "text", side: true, help: "Describe the image for people who can't see it." },
      { key: "coverCaption", label: "Cover caption", type: "text", side: true },
      { key: "coverCredit", label: "Cover credit", type: "text", side: true, help: "Photographer or source. Never guess." },
      { key: "featured", label: "Featured article", type: "boolean", side: true },
      ORDER,
      { key: "publishAt", label: "Publication date", type: "datetime", side: true, help: "Used for scheduling and shown on the article." },
      ...SEO,
      { key: "ogImage", label: "Social sharing image", type: "image", side: true, help: "Shown when the article is shared. Leave empty to use the cover." },
      { key: "editorNotes", label: "Editorial notes (internal)", type: "textarea", side: true },
    ],
  },
  editions: {
    id: "editions",
    collection: "Editions",
    title: "Magazine",
    singular: "edition",
    publicPath: "/magazine",
    listPath: "/magazine",
    titleField: "title",
    dateField: "publishDate",
    fields: [
      { key: "title", label: "Magazine title", type: "text", required: true },
      { key: "issueLabel", label: "Edition number", type: "text", help: "For example: Year 01 · Edition 01" },
      { key: "slogan", label: "Subtitle", type: "text", help: "The cover line." },
      { key: "edition", label: "Edition type", type: "text", help: "For example: International edition" },
      { key: "summary", label: "Description", type: "textarea" },
      { key: "credits", label: "Credits", type: "textarea" },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "cover", label: "Cover image", type: "image", side: true },
      { key: "publishDate", label: "Publication date", type: "date", side: true },
      { key: "pages", label: "Pages", type: "number", side: true },
      { key: "priceUsd", label: "Price (USD)", type: "number", side: true },
      { key: "readUrl", label: "Public reading link", type: "url", side: true, help: "Optional. A free digital edition or preview that EVERYONE may read. Never paste the paid flipbook here." },
      { key: "purchaseUrl", label: "Purchase link", type: "url", side: true, help: "Optional. Used only when no shop product is set below." },
      { key: "productSlug", label: "Shop product (URL slug)", type: "text", side: true, help: "The Wix Stores product readers buy, e.g. the-woman-of-steel-year-01-edition-01. Powers the “Get your copy” button." },
      { key: "flipbookUrl", label: "Flipbook link (internal)", type: "url", side: true, help: "Full edition. Kept for the team only — never shown on the public site." },
      { key: "pdfUrl", label: "PDF link (internal)", type: "url", side: true, help: "Full edition. Never shown on the public site." },
      { key: "externalUrl", label: "Other full-edition link (internal)", type: "url", side: true, help: "Never shown on the public site." },
      { key: "featured", label: "Featured edition", type: "boolean", side: true },
      ORDER,
      ...SEO,
    ],
  },
  events: {
    id: "events",
    collection: "Events",
    title: "Events",
    singular: "event",
    publicPath: "/events",
    listPath: "/events",
    titleField: "title",
    dateField: "startDate",
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "subtitle", label: "Subtitle", type: "text" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "organizer", label: "Organizer", type: "text", help: "Who runs the event, as search engines will read it. Leave empty if unsure." },
      { key: "venue", label: "Venue", type: "text" },
      { key: "address", label: "Address", type: "text" },
      { key: "city", label: "City", type: "text" },
      { key: "country", label: "Country", type: "text" },
      { key: "gallery", label: "Additional images", type: "images" },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "image", label: "Cover image", type: "image", side: true },
      { key: "category", label: "Event category", type: "select", side: true, options: [{ value: "", label: "—" }, { value: "launch", label: "Launch" }, { value: "conversation", label: "Conversation" }, { value: "gathering", label: "Gathering" }, { value: "workshop", label: "Workshop" }, { value: "award", label: "Award" }, { value: "other", label: "Other" }] },
      { key: "startDate", label: "Date", type: "date", side: true, required: true },
      { key: "startTime", label: "Start time", type: "time", side: true },
      { key: "endDate", label: "End date", type: "date", side: true },
      { key: "endTime", label: "End time", type: "time", side: true },
      { key: "timeZone", label: "Time zone", type: "select", side: true, options: ZONES },
      { key: "format", label: "Format", type: "select", side: true, options: [{ value: "in-person", label: "In person" }, { value: "online", label: "Online" }, { value: "hybrid", label: "Hybrid" }] },
      { key: "location", label: "Location (short)", type: "text", side: true, help: "Shown on cards, e.g. “Stamford, CT” or “Online”." },
      { key: "registrationUrl", label: "Registration link", type: "url", side: true },
      { key: "ticketUrl", label: "Tickets link", type: "url", side: true },
      { key: "externalUrl", label: "External event link", type: "url", side: true },
      { key: "featured", label: "Featured event", type: "boolean", side: true },
      ORDER,
      ...SEO,
    ],
  },
  podcasts: {
    id: "podcasts",
    collection: "Podcasts",
    title: "Podcast",
    singular: "episode",
    publicPath: "/events/podcast",
    listPath: "/events#podcast",
    titleField: "title",
    dateField: "publishAt",
    fields: [
      { key: "title", label: "Podcast title", type: "text", required: true, max: 140 },
      { key: "description", label: "Description", type: "textarea" },
      { key: "guestName", label: "Guest name", type: "text" },
      { key: "guestInfo", label: "About the guest", type: "textarea", help: "Only what the guest has confirmed." },
      { key: "audioFile", label: "Audio file", type: "media", accept: "audio", help: "Upload an MP3, M4A or WAV (up to 20 MB) — or use the external audio link below." },
      { key: "audioUrl", label: "External audio link", type: "url", help: "A direct link to the audio file, for example from your podcast host." },
      { key: "videoUrl", label: "Video link", type: "url", help: "A YouTube link or a direct link to a video file (MP4)." },
      { key: "spotifyUrl", label: "Spotify link", type: "url" },
      { key: "appleUrl", label: "Apple Podcasts link", type: "url" },
      { key: "youtubeUrl", label: "YouTube link", type: "url" },
      { key: "otherLinks", label: "Other listening or viewing links", type: "list", help: "One per line, as: Label | https://…" },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "cover", label: "Cover image", type: "image", side: true },
      { key: "episodeNumber", label: "Episode number", type: "number", side: true },
      { key: "season", label: "Season", type: "number", side: true },
      { key: "duration", label: "Episode duration", type: "text", side: true, help: "For example: 42 min" },
      { key: "recordedOn", label: "Recording date", type: "date", side: true },
      { key: "publishAt", label: "Publication date and time", type: "datetime", side: true },
      { key: "timeZone", label: "Time zone", type: "select", side: true, options: ZONES },
      { key: "featured", label: "Featured episode", type: "boolean", side: true },
      ORDER,
      ...SEO,
    ],
  },
  women: {
    id: "women",
    collection: "WomenOfSteel",
    title: "Women of Steel",
    singular: "profile",
    publicPath: "/women-of-steel",
    titleField: "name",
    dateField: "publishDate",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "headline", label: "Headline", type: "text", help: "Optional editorial title shown above the profile, e.g. “Name: four decades of…”. Leave empty to show the name." },
      { key: "summary", label: "Short introduction", type: "textarea", max: 280 },
      { key: "story", label: "Story", type: "textarea", help: "One paragraph per line. A line starting with “## ” is a section title. Put [[quote]] on its own line to place her quote there." },
      { key: "photoAlt", label: "Portrait description (alt text)", type: "text", help: "Describe the photo for readers who can't see it." },
      { key: "achievements", label: "Achievements", type: "textarea", help: "One per line. Only what she has confirmed." },
      { key: "quote", label: "Quote", type: "textarea", help: "Only words she approved for publication." },
      { key: "links", label: "Links", type: "list", help: "One link per line (website, social profiles)." },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "photo", label: "Portrait", type: "image", side: true },
      { key: "country", label: "Country", type: "text", side: true },
      { key: "publishDate", label: "Publication date", type: "date", side: true },
      { key: "approvedByProfile", label: "Approved by the woman portrayed", type: "boolean", side: true, help: "Required before publishing." },
      { key: "featured", label: "Featured", type: "boolean", side: true },
      ...SEO,
    ],
  },
  partners: {
    id: "partners",
    collection: "Partners",
    title: "Partners",
    singular: "partner",
    publicPath: "/partnerships",
    titleField: "name",
    fields: [
      { key: "name", label: "Partner name", type: "text", required: true },
      { key: "description", label: "Description", type: "textarea" },
      { key: "logo", label: "Logo", type: "image", side: true },
      { key: "website", label: "Website", type: "url", side: true },
      { key: "category", label: "Category", type: "select", side: true, options: [{ value: "", label: "—" }, { value: "sponsor", label: "Sponsor" }, { value: "media", label: "Media partner" }, { value: "community", label: "Community partner" }, { value: "advertiser", label: "Advertiser" }] },
      { key: "order", label: "Display order", type: "number", side: true },
      { key: "featured", label: "Featured", type: "boolean", side: true },
    ],
  },
};

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
