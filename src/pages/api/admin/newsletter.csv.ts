// Export newsletter sign-ups as CSV (administrators only) — for importing into an email tool.
import type { APIRoute } from "astro";
import { requireStaff } from "../../../lib/server/staff";
import { query, iso, HttpError } from "../../../lib/server/cms";

export const GET: APIRoute = async () => {
  try {
    await requireStaff("settings");
  } catch (e: any) {
    return new Response(e.message, { status: e instanceof HttpError ? e.status : 500 });
  }
  const rows: string[][] = [["email", "name", "consent", "consent_text", "language", "source", "status", "signed_up"]];
  for (let offset = 0; offset < 5000; offset += 100) {
    const { items } = await query("NewsletterSignups", { limit: 100, offset, sort: [{ fieldName: "_createdDate", order: "ASC" }] });
    for (const i of items) rows.push([i.email, i.name ?? "", i.consent ? "yes" : "no", i.consentText ?? "", i.language ?? "", i.source ?? "", i.status ?? "", iso(i._createdDate) ?? ""]);
    if (items.length < 100) break;
  }
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : /^[=+\-@]/.test(v) ? `'${v}` : v);
  const csv = rows.map((r) => r.map((v) => cell(String(v ?? ""))).join(",")).join("\r\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="newsletter-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
};
