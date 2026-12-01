// Navigation and languages — one place, used by the header, the mobile menu and the footer.
export const NAV = [
  { href: "/subjects", label: "Subjects", note: "Reportage, interviews and features" },
  { href: "/stories", label: "Stories", note: "Lives told in the first person" },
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

/** The live broadcast: a red button in the header, first in the mobile menu, listed in the footer. */
export const TV = { href: "/tv", full: "A Mulher de Aço TV — Live", note: "Live broadcasts" } as const;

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

/** Official social profiles — the single source for the footer icons and the Organization JSON-LD.
 *  URLs exactly as supplied by the client; add a network here (with its icon in SocialLinks.astro)
 *  only when there is a real, verified profile. */
export const SOCIAL = [
  { id: "facebook", label: "Facebook", url: "https://www.facebook.com/share/1fLnsvXbNf/?mibextid=wwXIfr" },
  { id: "instagram", label: "Instagram", url: "https://www.instagram.com/marrym88production?knvt=MWY5ZXpyZ3dsMWxwbw==" },
  { id: "youtube", label: "YouTube", url: "https://youtube.com/@mariaalves-m5u?si=LejaZradm2fxkwDU" },
] as const;
