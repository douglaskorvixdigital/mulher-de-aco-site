// Pages that moved to another section. The old address answers with a permanent (301) redirect,
// so links and search results keep working. Pure, so it is unit-tested.
const STORIES_MOVED: Record<string, string> = {
  // published as an article by mistake on Dec 11, 2026; it is an event
  "centro-civico-ecuatoriano-danbury-navidad-2026": "/events/christmas-celebration-ecuadorian-civic-center-danbury-2026",
};

/** Where an article that moved now lives, or null. */
export const movedStory = (slug: string): string | null => STORIES_MOVED[slug] ?? null;
