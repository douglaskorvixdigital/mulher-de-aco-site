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
      { href: "/about-the-founder", label: "Foundress" },
      { href: "/contact", label: "Contact" },
    ],
  },
  { href: "/shop", label: "Shop", note: "Editions and books" },
] as const;

/** The live broadcast: a red button in the header, first in the mobile menu, listed in the footer. */
export const TV = { href: "/tv", full: "A Mulher de Aço TV — Live", note: "Live broadcasts" } as const;

/** Portraits for the "women everywhere" bands: licensed stock photographs (Pexels license), stored in the
 *  site's Media Manager. Illustrative only — never presented as the women the magazine profiles. */
export const WOMEN_PHOTOS: { src: string; alt: string; focus?: string }[] = [
  { src: "https://static.wixstatic.com/media/25c71c_e0d9535936dd4151af9ced6ccfbba8ba~mv2.jpeg", alt: "A young woman in a denim jacket smiling outdoors at night" },
  { src: "https://static.wixstatic.com/media/25c71c_ffff994bb7874e8b81aafe791d742759~mv2.jpeg", alt: "An older woman with white hair and a warm smile" },
  { src: "https://static.wixstatic.com/media/25c71c_476bdadd45ce4877ba53c92bff229dd0~mv2.jpeg", alt: "A woman in a beige blazer standing by an office window", focus: "40% 50%" },
  { src: "https://static.wixstatic.com/media/25c71c_29c1226865834dad85bf8817d097e47f~mv2.jpeg", alt: "A smiling woman in a headwrap and a striped blouse" },
  { src: "https://static.wixstatic.com/media/25c71c_8e78978856394c1c9502fb5cfb8b88ca~mv2.jpeg", alt: "A woman athlete in the starting position on a running track" },
  { src: "https://static.wixstatic.com/media/25c71c_6cba8765fd3f4041a7f3abd3a76f9367~mv2.jpeg", alt: "A woman with a suitcase and handbag checking the time at an airport", focus: "45% 50%" },
  { src: "https://static.wixstatic.com/media/25c71c_29c5bf2b10aa4b3392f3a86cadde9aba~mv2.jpeg", alt: "A woman with long red hair smiling at a table" },
  { src: "https://static.wixstatic.com/media/25c71c_2559a392adff410e802402ffe440a548~mv2.jpeg", alt: "A woman with braided hair laughing under evening lights" },
  { src: "https://static.wixstatic.com/media/25c71c_1ba49b1226804cb0b4056060338e69e9~mv2.jpeg", alt: "Four friends laughing together by a fountain", focus: "55% 50%" },
  { src: "https://static.wixstatic.com/media/25c71c_b142a55abbe24d699f3a4d475d1011f1~mv2.jpeg", alt: "A woman in sunglasses smiling, close up" },
];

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
