// The editorial modules the admin manages, described once and shared by the admin UI (which
// renders a module-specific form from it) and the /api/admin endpoints (which accept only these
// fields and validate them). Adding a field here makes it editable everywhere.
export type FieldType = "text" | "textarea" | "slug" | "blocks" | "image" | "date" | "datetime" | "time" | "url" | "boolean" | "select" | "number" | "list" | "email";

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
}

export interface Module {
  id: string;
  collection: string;
  title: string;
  singular: string;
  publicPath: string; // public URL prefix, e.g. /stories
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
    title: "Stories",
    singular: "story",
    publicPath: "/stories",
    titleField: "title",
    dateField: "publishAt",
    fields: [
      { key: "title", label: "Title", type: "text", required: true, max: 140 },
      { key: "subtitle", label: "Subtitle", type: "textarea", max: 280, help: "Optional. Only if the author or editor wrote one." },
      { key: "body", label: "Body", type: "blocks", required: true },
      { key: "originalTitle", label: "Original-language title", type: "text", help: "When the story was written in another language (for example Portuguese)." },
      { key: "originalBody", label: "Original-language text", type: "blocks" },
      { key: "sources", label: "Sources", type: "textarea", help: "One per line. Links are allowed." },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "kind", label: "Format", type: "select", side: true, options: KINDS },
      { key: "category", label: "Category", type: "select", side: true, options: [] /* filled from EditorialCategories */ },
      { key: "byline", label: "Author (byline)", type: "text", side: true, required: true },
      { key: "series", label: "Series", type: "text", side: true },
      { key: "seriesPart", label: "Part", type: "number", side: true },
      { key: "language", label: "Language", type: "select", side: true, options: [{ value: "en", label: "English" }, { value: "pt-BR", label: "Português" }, { value: "es", label: "Español" }] },
      { key: "originalLanguage", label: "Original language", type: "select", side: true, options: [{ value: "", label: "—" }, { value: "pt-BR", label: "Português" }, { value: "es", label: "Español" }, { value: "en", label: "English" }] },
      { key: "cover", label: "Cover image", type: "image", side: true },
      { key: "coverAlt", label: "Cover alt text", type: "text", side: true, help: "Describe the image for people who can't see it." },
      { key: "coverCaption", label: "Cover caption", type: "text", side: true },
      { key: "coverCredit", label: "Cover credit", type: "text", side: true, help: "Photographer or source. Never guess." },
      { key: "featured", label: "Featured", type: "boolean", side: true },
      { key: "publishAt", label: "Publication date", type: "datetime", side: true, help: "Used for scheduling and shown on the story." },
      ...SEO,
      { key: "editorNotes", label: "Editorial notes (internal)", type: "textarea", side: true },
    ],
  },
  editions: {
    id: "editions",
    collection: "Editions",
    title: "Magazine",
    singular: "edition",
    publicPath: "/magazine",
    titleField: "title",
    dateField: "publishDate",
    fields: [
      { key: "title", label: "Edition title", type: "text", required: true },
      { key: "issueLabel", label: "Edition number / label", type: "text", help: "For example: Year 01 · Edition 01" },
      { key: "edition", label: "Edition type", type: "text", help: "For example: International edition" },
      { key: "slogan", label: "Cover line", type: "text" },
      { key: "summary", label: "Description", type: "textarea" },
      { key: "credits", label: "Credits", type: "textarea" },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "cover", label: "Cover image", type: "image", side: true },
      { key: "publishDate", label: "Publication date", type: "date", side: true },
      { key: "pages", label: "Pages", type: "number", side: true },
      { key: "priceUsd", label: "Price (USD)", type: "number", side: true },
      { key: "productSlug", label: "Shop product (URL slug)", type: "text", side: true, help: "The Wix Stores product readers buy, e.g. the-woman-of-steel-year-01-edition-01. Powers the “Get your copy” button." },
      { key: "flipbookUrl", label: "Flipbook link (internal)", type: "url", side: true, help: "Full edition. Kept for the team only — never shown on the public site." },
      { key: "pdfUrl", label: "PDF link (internal)", type: "url", side: true, help: "Full edition. Never shown on the public site." },
      { key: "externalUrl", label: "Other full-edition link (internal)", type: "url", side: true, help: "Never shown on the public site." },
      { key: "featured", label: "Featured edition", type: "boolean", side: true },
      ...SEO,
    ],
  },
  events: {
    id: "events",
    collection: "Events",
    title: "Events",
    singular: "event",
    publicPath: "/events",
    titleField: "title",
    dateField: "startDate",
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "subtitle", label: "Subtitle", type: "text" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "venue", label: "Venue", type: "text" },
      { key: "address", label: "Address", type: "text" },
      { key: "city", label: "City", type: "text" },
      { key: "country", label: "Country", type: "text" },
      { key: "gallery", label: "Gallery image links", type: "list", help: "One image link per line (from the media library)." },
      { key: "slug", label: "URL slug", type: "slug", side: true, required: true },
      { key: "image", label: "Event image", type: "image", side: true },
      { key: "startDate", label: "Date", type: "date", side: true, required: true },
      { key: "startTime", label: "Start time", type: "time", side: true },
      { key: "endDate", label: "End date", type: "date", side: true },
      { key: "endTime", label: "End time", type: "time", side: true },
      { key: "timeZone", label: "Time zone", type: "select", side: true, options: ["", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Sao_Paulo", "Europe/Lisbon", "Europe/London", "Europe/Rome", "Europe/Paris", "UTC"].map((z) => ({ value: z, label: z || "—" })) },
      { key: "isOnline", label: "Online event", type: "boolean", side: true },
      { key: "location", label: "Location (short)", type: "text", side: true, help: "Shown on cards, e.g. “Stamford, CT” or “Online”." },
      { key: "registrationUrl", label: "Registration link", type: "url", side: true },
      { key: "ticketUrl", label: "Tickets link", type: "url", side: true },
      { key: "externalUrl", label: "More information link", type: "url", side: true },
      { key: "featured", label: "Featured", type: "boolean", side: true },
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
      { key: "summary", label: "Short introduction", type: "textarea", max: 280 },
      { key: "story", label: "Story", type: "textarea" },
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
