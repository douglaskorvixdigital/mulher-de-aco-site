// Integration tests for the admin API: the real endpoint code runs against in-memory doubles of the
// Wix SDK (tests/mocks). They prove the server-side rules — sign-in, staff record, role, CSRF guard,
// workflow, validation, audit — without a real login. They do NOT prove the real Wix member login or
// that Wix accepts the SDK calls; that needs a staff member signed in on a preview or the live site.
// Run: npm run test:integration
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db, reset } from "../mocks/wix-data";
import * as create from "../../src/pages/api/admin/items/[module]/index";
import * as item from "../../src/pages/api/admin/items/[module]/[id]";
import * as content from "../../src/pages/api/admin/content/[key]";
import * as staffApi from "../../src/pages/api/admin/staff";
import * as submissions from "../../src/pages/api/admin/submissions";
import * as csv from "../../src/pages/api/admin/newsletter.csv";
import * as media from "../../src/pages/api/admin/media";
import * as newsletter from "../../src/pages/api/newsletter";

const ORIGIN = "http://localhost:4321";
const ADMIN = { _id: "m-admin", loginEmail: "admin@example.test", profile: { nickname: "Ada" } };
const EDITOR = { _id: "m-editor", loginEmail: "editor@example.test", profile: { nickname: "Eve" } };
const STRANGER = { _id: "m-x", loginEmail: "x@example.test" };
const STORY = { byline: "M", body: { blocks: [{ t: "p", text: "Text" }] } };
const as = (m: any) => ((globalThis as any).__member = m);

function call(handler: any, method: string, path: string, { body, params = {}, headers = {} }: { body?: any; params?: any; headers?: Record<string, string> } = {}) {
  const url = new URL(ORIGIN + path);
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGIN, "x-mda-admin": "1", ...headers };
  for (const [k, v] of Object.entries(h)) if (v === "") delete h[k];
  const request = new Request(url, { method, headers: h, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return handler({ request, params, url } as any) as Promise<Response>;
}
const out = async (r: Response) => ({ status: r.status, body: await r.json().catch(() => null) });

beforeEach(() => {
  reset({
    PortalStaff: [
      { _id: "s-admin", memberId: "m-admin", email: "admin@example.test", name: "Ada", role: "admin", active: true },
      { _id: "s-editor", email: "editor@example.test", name: "Eve", role: "editor", active: true },
      { _id: "s-old", memberId: "m-old", email: "old@example.test", role: "editor", active: false },
    ],
    Stories: [
      { _id: "st-live", title: "Live story", slug: "live-story", status: "published", body: { blocks: [{ t: "p", text: "x" }] } },
      { _id: "st-draft", title: "Draft story", slug: "draft-story", status: "draft", body: { blocks: [{ t: "p", text: "x" }] } },
      { _id: "st-empty", title: "Empty", slug: "empty", status: "pending" },
    ],
    WomenOfSteel: [{ _id: "w1", name: "A woman", slug: "a-woman", status: "pending", approvedByProfile: false }],
  });
  as(null);
});

// ── who may call ─────────────────────────────────────────────────────────────────────────────
test("no member session → 401, nothing written", async () => {
  const r = await out(await call(create.POST, "POST", "/api/admin/items/stories", { params: { module: "stories" }, body: { title: "T", ...STORY } }));
  assert.equal(r.status, 401);
  assert.equal(db.Stories.length, 3);
});
test("a member without a staff record, or with a deactivated one → 401", async () => {
  as(STRANGER);
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "T", ...STORY } })).status, 401);
  as({ _id: "m-old", loginEmail: "old@example.test" });
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "T", ...STORY } })).status, 401);
});
test("staff found by login email when the record has no member id yet", async () => {
  as(EDITOR);
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "By email", ...STORY } })).status, 200);
});
test("CSRF: missing admin header or foreign Origin → 403; the forwarded production origin is accepted", async () => {
  as(ADMIN);
  const p = { params: { module: "stories" }, body: { title: "T", ...STORY } };
  assert.equal((await call(create.POST, "POST", "/x", { ...p, headers: { "x-mda-admin": "" } })).status, 403);
  assert.equal((await call(create.POST, "POST", "/x", { ...p, headers: { origin: "https://evil.example" } })).status, 403);
  const ok = await call(create.POST, "POST", "/x", { ...p, headers: { origin: "https://www.amulherdeaco.com", "x-wix-forwarded-url": "https://www.amulherdeaco.com/api/admin/items/stories" } });
  assert.equal(ok.status, 200);
});
test("unknown content type → 404", async () => {
  as(ADMIN);
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "users" }, body: { title: "T", ...STORY } })).status, 404);
});

// ── create & save ────────────────────────────────────────────────────────────────────────────
test("editor creates a story: always a draft, slug from title, audited with the editor's name", async () => {
  as(EDITOR);
  const r = await out(await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "Ação nova", status: "published", ...STORY } }));
  assert.equal(r.status, 200);
  const s = db.Stories.find((i) => i._id === r.body.id)!;
  assert.equal(s.status, "draft", "status from the body is ignored");
  assert.equal(s.slug, "acao-nova");
  assert.ok(db.AuditLog.some((a) => a.action === "create" && a.entityId === s._id && a.actor === "Eve"));
});
test("required fields are enforced on create", async () => {
  as(ADMIN);
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "No body" } })).status, 422);
});
test("duplicate slug → 409", async () => {
  as(ADMIN);
  assert.equal((await call(create.POST, "POST", "/x", { params: { module: "stories" }, body: { title: "Live story", ...STORY } })).status, 409);
});
test("editor can save a draft but not change live content; admin can", async () => {
  as(EDITOR);
  assert.equal((await call(item.PUT, "PUT", "/x", { params: { module: "stories", id: "st-draft" }, body: { title: "Edited" } })).status, 200);
  assert.equal(db.Stories.find((i) => i._id === "st-draft")!.title, "Edited");
  assert.equal((await call(item.PUT, "PUT", "/x", { params: { module: "stories", id: "st-live" }, body: { title: "Hacked" } })).status, 403);
  assert.equal(db.Stories.find((i) => i._id === "st-live")!.title, "Live story");
  as(ADMIN);
  assert.equal((await call(item.PUT, "PUT", "/x", { params: { module: "stories", id: "st-live" }, body: { title: "Fixed typo" } })).status, 200);
});
test("saving cannot change status or system fields", async () => {
  as(EDITOR);
  await call(item.PUT, "PUT", "/x", { params: { module: "stories", id: "st-draft" }, body: { status: "published", _owner: "me" } });
  const s = db.Stories.find((i) => i._id === "st-draft")!;
  assert.equal(s.status, "draft");
  assert.ok(!("_owner" in s));
});
test("unsafe links are refused on save", async () => {
  as(ADMIN);
  db.Editions = [{ _id: "e1", title: "Ed", slug: "ed", status: "draft" }];
  const r = await call(item.PUT, "PUT", "/x", { params: { module: "editions", id: "e1" }, body: { flipbookUrl: "javascript:alert(1)" } });
  assert.equal(r.status, 422);
});

// ── workflow ─────────────────────────────────────────────────────────────────────────────────
test("editor submits for review but cannot publish; admin publishes", async () => {
  as(EDITOR);
  assert.equal((await out(await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-draft" }, body: { action: "submit" } }))).body.status, "pending");
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-draft" }, body: { action: "publish" } })).status, 403);
  as(ADMIN);
  assert.equal((await out(await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-draft" }, body: { action: "publish" } }))).body.status, "published");
  assert.ok(db.Stories.find((i) => i._id === "st-draft")!.publishAt, "publication date set on publish");
});
test("a story without a body cannot be published; a profile needs the portrayed woman's approval", async () => {
  as(ADMIN);
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-empty" }, body: { action: "publish" } })).status, 422);
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "women", id: "w1" }, body: { action: "publish" } })).status, 422);
});
test("scheduling needs a future date", async () => {
  as(ADMIN);
  const p = { params: { module: "stories", id: "st-draft" } };
  assert.equal((await call(item.POST, "POST", "/x", { ...p, body: { action: "schedule", at: new Date(Date.now() - 3600e3).toISOString() } })).status, 422);
  const r = await out(await call(item.POST, "POST", "/x", { ...p, body: { action: "schedule", at: new Date(Date.now() + 86400e3).toISOString() } }));
  assert.equal(r.body.status, "scheduled");
});
test("transitions from the wrong state are refused; unknown actions too", async () => {
  as(ADMIN);
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-draft" }, body: { action: "restore" } })).status, 409);
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "stories", id: "st-draft" }, body: { action: "explode" } })).status, 400);
});
test("delete: editors never; live items must be unpublished first; admin deletes a draft", async () => {
  as(EDITOR);
  assert.equal((await call(item.DELETE, "DELETE", "/x", { params: { module: "stories", id: "st-draft" } })).status, 403);
  as(ADMIN);
  assert.equal((await call(item.DELETE, "DELETE", "/x", { params: { module: "stories", id: "st-live" } })).status, 409);
  assert.equal((await call(item.DELETE, "DELETE", "/x", { params: { module: "stories", id: "st-draft" } })).status, 200);
  assert.ok(!db.Stories.some((i) => i._id === "st-draft"));
  assert.ok(db.AuditLog.some((a) => a.action === "delete" && a.entityId === "st-draft"));
});

// ── site content, staff, submissions, exports ────────────────────────────────────────────────
test("site content: editors edit Home drafts, only admins touch settings/legal or publish; unknown keys dropped", async () => {
  as(EDITOR);
  assert.equal((await call(content.PUT, "PUT", "/x", { params: { key: "settings" }, body: { draft: { tagline: "x" } } })).status, 403);
  assert.equal((await call(content.PUT, "PUT", "/x", { params: { key: "home" }, body: { draft: { heroKicker: "Hi", evil: "<script>" } } })).status, 200);
  const rec = db.SiteContent.find((r) => r.key === "home")!;
  assert.equal(rec.draft.heroKicker, "Hi");
  assert.ok(!("evil" in rec.draft));
  assert.equal((await call(content.POST, "POST", "/x", { params: { key: "home" } })).status, 403);
  as(ADMIN);
  assert.equal((await call(content.POST, "POST", "/x", { params: { key: "home" } })).status, 200);
  assert.equal(db.SiteContent.find((r) => r.key === "home")!.published.heroKicker, "Hi");
  assert.equal((await call(content.PUT, "PUT", "/x", { params: { key: "nope" }, body: { draft: {} } })).status, 404);
});
test("staff management: admins only, valid email, no self-demotion or self-deactivation", async () => {
  as(EDITOR);
  assert.equal((await call(staffApi.POST, "POST", "/x", { body: { action: "add", email: "n@example.test", role: "admin" } })).status, 403);
  as(ADMIN);
  assert.equal((await call(staffApi.POST, "POST", "/x", { body: { action: "add", email: "nope", role: "editor" } })).status, 422);
  assert.equal((await call(staffApi.POST, "POST", "/x", { body: { action: "add", email: "N@Example.test", role: "editor" } })).status, 200);
  assert.ok(db.PortalStaff.some((s) => s.email === "n@example.test" && s.role === "editor"));
  assert.equal((await call(staffApi.POST, "POST", "/x", { body: { action: "role", id: "s-admin", role: "editor" } })).status, 409);
  assert.equal((await call(staffApi.POST, "POST", "/x", { body: { action: "active", id: "s-admin", active: false } })).status, 409);
});
test("submission review: known states only, stored beside the form (forms untouched)", async () => {
  as(EDITOR);
  assert.equal((await call(submissions.POST, "POST", "/x", { body: { submissionId: "sub1", formId: "f1", status: "hacked" } })).status, 422);
  assert.equal((await call(submissions.POST, "POST", "/x", { body: { submissionId: "sub1", formId: "f1", status: "in-review", notes: "ok" } })).status, 200);
  assert.equal(db.SubmissionReviews[0].reviewer, "Eve");
});
test("newsletter export: admins only, spreadsheet formulas neutralised", async () => {
  db.NewsletterSignups = [{ _id: "n1", email: "a@example.test", name: "=HYPERLINK(\"x\")", consent: true }];
  as(EDITOR);
  assert.equal((await csv.GET({} as any)).status, 403);
  as(ADMIN);
  const r = await csv.GET({} as any);
  assert.equal(r.status, 200);
  const text = await r.text();
  assert.match(text, /a@example\.test/);
  assert.ok(!/,=HYPERLINK/.test(text), text);
});
test("media library requires staff", async () => {
  const r = await media.GET?.({ request: new Request(ORIGIN + "/api/admin/media"), url: new URL(ORIGIN + "/api/admin/media"), params: {} } as any);
  if (r) assert.equal(r.status, 401);
});

// ── public newsletter sign-up ────────────────────────────────────────────────────────────────
const signup = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return newsletter.POST({ request: new Request(ORIGIN + "/api/newsletter", { method: "POST", body: fd }) } as any);
};
test("newsletter: bots are not stored, consent is required, duplicates are not repeated", async () => {
  const old = String(Date.now() - 10_000);
  assert.equal((await signup({ email: "b@example.test", consent: "yes", company_website: "spam", t: old })).status, 200);
  assert.equal(db.NewsletterSignups?.length ?? 0, 0, "honeypot");
  assert.equal((await signup({ email: "b@example.test", t: old })).status, 422);
  assert.equal((await signup({ email: "not-an-email", consent: "yes", t: old })).status, 422);
  assert.equal((await signup({ email: "B@example.test", consent: "yes", t: old })).status, 200);
  assert.equal((await signup({ email: "b@example.test", consent: "yes", t: old })).status, 200);
  assert.equal(db.NewsletterSignups.length, 1);
  assert.equal(db.NewsletterSignups[0].email, "b@example.test");
  assert.equal(db.NewsletterSignups[0].consent, true);
});
