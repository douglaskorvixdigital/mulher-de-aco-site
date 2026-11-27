// Navigation and languages — one place, used by the header, the mobile menu and the footer.
export const NAV = [
  { href: "/subjects", label: "Subjects", note: "Articles, reports and interviews by subject" },
  { href: "/stories", label: "Stories", note: "Reportage, interviews and essays" },
  { href: "/magazine", label: "Magazine", note: "Editions and archive" },
  { href: "/women-of-steel", label: "Women of Steel", note: "Profiles and journeys" },
  { href: "/events", label: "Events", note: "Gatherings of the magazine" },
  { href: "/partnerships", label: "Partnerships", note: "Advertise and collaborate" },
  {
    href: "/about",
    label: "About",
    note: "Who we are",
    children: [
      { href: "/about", label: "About us" },
      { href: "/mission-vision", label: "Mission & vision" },
      { href: "/about-the-founder", label: "Founder" },
      { href: "/contact", label: "Contact" },
    ],
  },
  { href: "/shop", label: "Shop", note: "Editions and books" },
] as const;

export const PARTICIPATE = [
  { href: "/share-your-story", label: "Share your story" },
  { href: "/share-your-story?about=someone-else", label: "Nominate a woman" },
  { href: "/partnerships#inquiry", label: "Become a partner" },
  { href: "/#newsletter", label: "Join the community" },
  { href: "/contact", label: "Contact us" },
];

export const LEGAL = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
];

/** English is the original. Portuguese exists natively where the source text is Portuguese (for
 *  example a story's original-language version). Other languages open Google Translate's public
 *  page translation in a new tab — the embeddable Website Translator widget was retired by Google
 *  on 1 October 2026, so it is deliberately not used. */
export const LANGUAGES = [
  { code: "en", label: "English", native: "English" },
  { code: "pt", label: "Portuguese", native: "Português" },
  { code: "es", label: "Spanish", native: "Español" },
  { code: "fr", label: "French", native: "Français" },
  { code: "it", label: "Italian", native: "Italiano" },
  { code: "de", label: "German", native: "Deutsch" },
] as const;

export const translateUrl = (pageUrl: string, lang: string) =>
  `https://translate.google.com/translate?sl=en&tl=${encodeURIComponent(lang)}&u=${encodeURIComponent(pageUrl)}`;
