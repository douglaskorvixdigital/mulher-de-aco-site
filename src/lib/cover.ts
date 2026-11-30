// An article's cover, ready for an <img>. When the image's size is known (Wix media ids carry it)
// the whole photograph is requested at its own proportion and the page crops it around the
// article's focal point, so one file serves the landscape lead, the portrait card and the phone
// without cutting a face. Otherwise it falls back to a file already cropped to the box.
import { imgSrc } from "../wix/media";

const POSITION: Record<string, string> = { top: "50% 10%", upper: "50% 25%", bottom: "50% 80%" };

const WIDTHS = [480, 800, 1200, 1600];
/** The photograph's own size, carried in the value's fragment (Wix ids and admin picks have it). */
function origin(v: any): { w: number; h: number } | null {
  const n = (k: string) => Number(String(v ?? "").match(new RegExp("[#&]origin" + k + "=(\\d+)"))?.[1]) || 0;
  const w = n("Width"), h = n("Height");
  return w && h ? { w, h } : null;
}

export function coverImage(story: Record<string, any>, box: { width: number; height: number }) {
  const v = story.cover;
  if (!v) return null;
  const size = origin(v);
  const position = POSITION[story.coverFocus] ?? "50% 50%";
  if (!size) return { src: imgSrc(v, box.width, box.height), srcset: undefined, width: box.width, height: box.height, position };
  const ratio = size.h / size.w;
  const widths = WIDTHS.filter((w) => w < size.w).concat(Math.min(size.w, WIDTHS[WIDTHS.length - 1]));
  if (widths[widths.length - 1] === widths[widths.length - 2]) widths.pop();
  const at = (w: number) => imgSrc(v, w, Math.round(w * ratio));
  const largest = widths[widths.length - 1];
  return { src: at(largest), srcset: widths.map((w) => `${at(w)} ${w}w`).join(", "), width: largest, height: Math.round(largest * ratio), position };
}
