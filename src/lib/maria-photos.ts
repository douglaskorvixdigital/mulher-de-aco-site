// Maria's photographs from her years in road running and track and field. Real photographs supplied
// by the client (originals preserved untouched in content/photos/originals). The web versions in
// /public/images/maria are resized WebP copies; the only crop removes the caption strip the
// photographer printed along the bottom edge — that caption is shown here as real text instead.
// Captions and credits come ONLY from what is printed on each photograph. Nothing is inferred:
// no placings, times or titles that the photo itself does not state.
export interface MariaPhoto {
  id: string;
  /** Available WebP widths (px) in /images/maria/<id>-<w>.webp */
  widths: number[];
  /** Intrinsic size of the largest file — sets the aspect ratio, so nothing shifts while loading. */
  width: number;
  height: number;
  alt: string;
  caption: string;
  credit?: string;
}

const TIAO = "Photo: Tião Moreira (@tiaophotos)";

export const MARIA_PHOTOS = {
  trophy2007: {
    id: "trophy-2007-guaratingueta",
    widths: [480, 960],
    width: 960,
    height: 1268,
    alt: "Maria smiling on the awards stage, holding a trophy above her head",
    caption: "73rd Prova Pedestre 9 de Julho · Guaratinguetá, SP · 2007",
    credit: TIAO,
  },
  fog2009: {
    id: "road-2009-pocos-de-caldas",
    widths: [480, 960],
    width: 960,
    height: 1140,
    alt: "Maria running uphill on a red dirt road in thick fog, wearing race number 011",
    caption: "Volta ao Cristo · Poços de Caldas, MG · 2009",
    credit: TIAO,
  },
  cotia2006: {
    id: "road-2006-cotia",
    widths: [480, 960],
    width: 960,
    height: 1129,
    alt: "Maria in full stride on an asphalt road, race number 146, runners following behind",
    caption: "Corrida de Natal · Cotia, SP · December 2006",
    credit: TIAO,
  },
  santos2006: {
    id: "road-2006-santos-dumont",
    widths: [480, 933],
    width: 933,
    height: 1225,
    alt: "Maria running past the crowd at the barriers, race number 41",
    caption: "Corrida Santos Dumont · 2006",
    credit: TIAO,
  },
  saoBernardo2005: {
    id: "road-2005-sao-bernardo",
    widths: [480, 960],
    width: 960,
    height: 1388,
    alt: "Maria checking her watch after crossing the line, race number 70",
    caption: "Half Marathon of São Bernardo do Campo · 2005",
    credit: TIAO,
  },
  podium: {
    id: "podium-corrida-da-fogueira",
    widths: [480, 960],
    width: 960,
    height: 640,
    alt: "Five women standing on the podium of the 34th Corrida da Fogueira, raising their trophies",
    caption: "On the podium · 34th Corrida da Fogueira",
  },
} satisfies Record<string, MariaPhoto>;

export const photoSrc = (p: MariaPhoto, w?: number) => `/images/maria/${p.id}-${w ?? p.widths[p.widths.length - 1]}.webp`;
export const photoSrcSet = (p: MariaPhoto) => p.widths.map((w) => `${photoSrc(p, w)} ${w}w`).join(", ");
