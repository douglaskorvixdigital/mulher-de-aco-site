// Input validation for editorial modules. Pure, so it is unit-tested.
import { slugify, type Module } from "./modules";
import { blocksOf } from "./blocks";
import { HttpError } from "./http-error";

/** Keep only the module's fields, coerce types, check required fields and limits. */
export function clean(m: Module, input: Record<string, any>, { partial = false } = {}) {
  const out: Record<string, any> = {};
  const errors: Record<string, string> = {};
  for (const f of m.fields) {
    if (!(f.key in input)) {
      if (!partial && f.required) errors[f.key] = `${f.label} is required.`;
      continue;
    }
    let v = input[f.key];
    switch (f.type) {
      case "boolean": v = !!v; break;
      case "number": v = v === "" || v == null ? null : Number(v); if (v != null && !Number.isFinite(v)) errors[f.key] = `${f.label} must be a number.`; break;
      case "blocks": v = { blocks: blocksOf(v).map((b: any) => ({ ...b, text: typeof b.text === "string" ? b.text.slice(0, 20000) : b.text })) }; break;
      case "list": v = (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((s: string) => String(s).trim()).filter(Boolean).slice(0, 50); break;
      case "slug": v = slugify(String(v ?? "")); break;
      case "url": v = String(v ?? "").trim(); if (v && !/^https?:\/\//i.test(v)) errors[f.key] = `${f.label} must start with https://`; break;
      case "datetime": v = v ? new Date(v) : null; if (v && isNaN(v.getTime())) errors[f.key] = `${f.label} is not a valid date.`; break;
      case "date": v = v ? new Date(String(v).slice(0, 10) + "T00:00:00Z") : null; if (v && isNaN(v.getTime())) errors[f.key] = `${f.label} is not a valid date.`; break;
      case "time": v = String(v ?? "").trim(); if (v && !/^\d{1,2}:\d{2}$/.test(v)) errors[f.key] = `${f.label} must look like 19:30.`; break;
      default: v = v == null ? "" : String(v);
    }
    if (typeof v === "string" && f.max && v.length > f.max * 1.5) errors[f.key] = `${f.label} is too long.`;
    const empty = v === "" || v == null || (f.type === "blocks" && !v.blocks.length);
    if (f.required && empty) errors[f.key] = `${f.label} is required.`;
    out[f.key] = v;
  }
  if (Object.keys(errors).length) throw Object.assign(new HttpError(422, Object.values(errors)[0]), { errors });
  return out;
}
