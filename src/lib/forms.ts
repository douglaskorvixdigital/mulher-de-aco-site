// The site's Wix Forms and the CMS collections Wix keeps their submissions in.
export const FORMS = [
  { id: "6d9763ea-3500-4e0b-9613-4b27414b57b2", label: "Stories & nominations", collection: "WixForms/6d9763ea-3500-4e0b-9613-4b27414b57b2" },
  { id: "aa37df77-7ac8-4cd0-9b88-fc8ac5b7bdd1", label: "Partnership inquiries", collection: "WixForms/aa37df77-7ac8-4cd0-9b88-fc8ac5b7bdd1" },
  { id: "d24f23c5-b9a2-4755-89f2-6f245830147a", label: "Contact messages", collection: "WixForms/d24f23c5-b9a2-4755-89f2-6f245830147a" },
] as const;

export const REVIEW_STATES = [
  { value: "new", label: "New" },
  { value: "in-review", label: "In review" },
  { value: "contacted", label: "Contacted" },
  { value: "approved", label: "Approved for editorial" },
  { value: "drafted", label: "Draft created" },
  { value: "declined", label: "Declined" },
] as const;

/** Readable label for a Wix Forms field key such as "tell_us_the_story_f5j3ee". */
export const fieldLabel = (key: string) =>
  key.replace(/_[a-z0-9]{6}$/, "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
