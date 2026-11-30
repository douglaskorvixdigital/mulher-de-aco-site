// Checks what an anonymous visitor can read from the site's Wix CMS with only the PUBLIC client id
// (the same id every browser receives). Run: node --env-file=.env.local tests/public-api-exposure.mjs
// Read-only. Reports, per collection, whether items are readable and which sensitive fields leak.
import { createClient, OAuthStrategy } from "@wix/sdk";
import { items } from "@wix/data";

const clientId = process.env.WIX_CLIENT_ID;
if (!clientId) throw new Error("WIX_CLIENT_ID missing (run with --env-file=.env.local)");
const visitor = createClient({ modules: { items }, auth: OAuthStrategy({ clientId }) });

const SENSITIVE = ["flipbookUrl", "pdfUrl", "externalUrl", "body", "originalBody", "editorNotes", "email", "memberId", "draft", "notes"];
const COLLECTIONS = ["Editions", "Events", "WomenOfSteel", "Partners", "Stories", "Podcasts", "SiteContent", "PortalStaff", "NewsletterSignups", "SubmissionReviews", "AuditLog", "EditorialCategories"];

const report = {};
for (const c of COLLECTIONS) {
  try {
    const res = await visitor.items.query(c).limit(50).find();
    const leaked = new Set();
    for (const it of res.items) for (const k of SENSITIVE) if (it[k]) leaked.add(k);
    report[c] = { readable: true, items: res.items.length, sensitiveFieldsReadable: [...leaked], statuses: [...new Set(res.items.map((i) => i.status ?? "(none)"))] };
  } catch (e) {
    report[c] = { readable: false, error: String(e?.message ?? e).slice(0, 120) };
  }
}
console.log(JSON.stringify(report, null, 1));
