// Integration tests for the content-management upgrade: the real endpoint code (podcasts through
// the shared items API, products on the Wix Stores double, /api/admin/tools, audio uploads) runs
// against in-memory doubles of the Wix SDK. They prove the server-side rules — who may do what,
// validation, drafts, CSRF — without a real login. They do NOT prove the real Wix member login or
// that Wix accepts the calls; that needs a staff member signed in on a preview.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db, reset } from "../mocks/wix-data";
import { catalog, calls, resetCatalog } from "../mocks/wix-stores";
import { categoryCalls } from "../mocks/wix-categories";
import * as create from "../../src/pages/api/admin/items/[module]/index";
import * as item from "../../src/pages/api/admin/items/[module]/[id]";
import * as tools from "../../src/pages/api/admin/tools";
import * as products from "../../src/pages/api/admin/products/index";
import * as product from "../../src/pages/api/admin/products/[id]";
import * as media from "../../src/pages/api/admin/media";
import { livePodcasts, liveEditions, bySlug } from "../../src/lib/server/content";
import { shopMeta } from "../../src/lib/server/products";

const ORIGIN = "http://localhost:4321";
const ADMIN = { _id: "m-admin", loginEmail: "admin@example.test", profile: { nickname: "Maria" } };
const EDITOR = { _id: "m-editor", loginEmail: "editor@example.test", profile: { nickname: "Eve" } };
const as = (m: any) => ((globalThis as any).__member = m);

function call(handler: any, method: string, path: string, { body, params = {}, headers = {} }: { body?: any; params?: any; headers?: Record<string, string> } = {}) {
  const url = new URL(ORIGIN + path);
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGIN, "x-mda-admin": "1", ...headers };
  for (const [k, v] of Object.entries(h)) if (v === "") delete h[k];
  const request = new Request(url, { method, headers: h, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return handler({ request, params, url } as any) as Promise<Response>;
}
const out = async (r: Response) => ({ status: r.status, body: await r.json().catch(() => null) });
const P = { module: "podcasts" };
const EPISODE = { title: "Crossing borders", slug: "crossing-borders", guestName: "Ana", audioUrl: "https://host.example/ep1.mp3", spotifyUrl: "https://open.spotify.com/episode/x" };
const PRODUCT = { name: "Edition 02", description: "The second edition.", images: ["https://static.wixstatic.com/media/a.jpg"], price: "25", sku: "ED02", stockMode: "quantity", quantity: 40, categoryId: "cat-magazines", featured: true, order: 1 };

beforeEach(() => {
  reset({
    PortalStaff: [
      { _id: "s-admin", memberId: "m-admin", email: "admin@example.test", name: "Maria", role: "admin", active: true },
      { _id: "s-editor", email: "editor@example.test", name: "Eve", role: "editor", active: true },
    ],
    Editions: [{ _id: "e1", title: "Edition 01", slug: "e-01", status: "published", flipbookUrl: "https://heyzine.example/secret", readUrl: "https://preview.example/e01", order: 2 }],
  });
  resetCatalog();
  categoryCalls.length = 0;
  as(null);
});

// ── who is looking ─────────────────────────────────────────────────────────────────────────
const toolsFor = async (path: string) => out(await call(tools.GET, "GET", "/api/admin/tools?path=" + encodeURIComponent(path), { headers: { "x-mda-admin": "" } }));
test("/api/admin/tools: visitors get 401 and nothing else; staff get the page's buttons and edit links", async () => {
  const anon = await toolsFor("/magazine");
  assert.equal(anon.status, 401);
  assert.deepEqual(Object.keys(anon.body), ["error"]);
  as(EDITOR);
  const list = await toolsFor("/magazine");
  assert.equal(list.status, 200);
  assert.deepEqual(list.body, { name: "Eve", actions: [{ label: "Add new magazine", href: "/admin/editions/new" }], edit: { "/magazine/e-01": "/admin/editions/e1" } });
  assert.deepEqual((await toolsFor("/magazine/e-01")).body.actions[0], { label: "Edit this edition", href: "/admin/editions/e1" });
  assert.deepEqual((await toolsFor("/events")).body.actions.map((x: any) => x.label), ["Add new event", "Add new podcast"]);
  assert.deepEqual((await toolsFor("/subjects")).body.actions.map((x: any) => x.label), ["Add new article"]);
  assert.deepEqual((await toolsFor("/shop")).body.actions, [], "products are for administrators");
  assert.deepEqual((await toolsFor("/about")).body.actions, []);
  as(ADMIN);
  assert.deepEqual((await toolsFor("/shop")).body.actions.map((x: any) => x.href), ["/admin/shop/new", "/admin/shop"]);
  resetCatalog([{ _id: "p9", slug: "edition-02", name: "Edition 02", revision: "1" }]);
  assert.equal((await toolsFor("/products/edition-02")).body.actions[0].href, "/admin/shop/p9");
});

// ── podcasts (a new module on the shared, already-tested workflow) ────────────────────────────
test("podcast: created as a draft, invisible publicly until an admin publishes it", async () => {
  as(EDITOR);
  const c = await out(await call(create.POST, "POST", "/api/admin/items/podcasts", { params: P, body: EPISODE }));
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(db.Podcasts[0].status, "draft");
  assert.equal((await livePodcasts()).length, 0, "drafts never reach the public page");
  assert.equal(await bySlug("Podcasts", "crossing-borders", "publishAt"), null, "nor the episode page");
  assert.equal((await call(item.POST, "POST", "/x", { params: { ...P, id: c.body.id }, body: { action: "publish" } })).status, 403, "editors cannot publish");
  as(ADMIN);
  assert.equal((await call(item.POST, "POST", "/x", { params: { ...P, id: c.body.id }, body: { action: "publish" } })).status, 200);
  const live = await livePodcasts();
  assert.equal(live.length, 1);
  assert.ok(live[0].publishAt, "publishing stamps the publication date");
  assert.equal((await call(item.DELETE, "DELETE", "/x", { params: { ...P, id: c.body.id } })).status, 409, "live episodes must be unpublished before deleting");
  assert.equal((await call(item.POST, "POST", "/x", { params: { ...P, id: c.body.id }, body: { action: "unpublish" } })).status, 200);
  assert.equal((await livePodcasts()).length, 0, "unpublished episodes disappear");
  assert.equal((await call(item.DELETE, "DELETE", "/x", { params: { ...P, id: c.body.id } })).status, 200);
  assert.equal(db.Podcasts.length, 0);
});

test("podcast: unsafe audio and listening links are refused", async () => {
  as(ADMIN);
  for (const bad of [{ audioFile: "javascript:alert(1)" }, { spotifyUrl: "javascript:alert(1)" }, { videoUrl: "data:text/html,x" }]) {
    const r = await out(await call(create.POST, "POST", "/x", { params: P, body: { ...EPISODE, ...bad } }));
    assert.equal(r.status, 422, JSON.stringify(bad));
  }
  assert.equal(db.Podcasts, undefined);
});

test("podcasts read as empty (not an error) while the collection does not exist yet", async () => {
  // reset() leaves no Podcasts collection: the mock returns [], the real SDK throws — both → []
  assert.deepEqual(await livePodcasts(), []);
});

// ── magazine ──────────────────────────────────────────────────────────────────────────────────
test("magazine: new reading/purchase/order fields save; the flipbook still never reaches the public", async () => {
  as(ADMIN);
  const c = await out(await call(create.POST, "POST", "/x", { params: { module: "editions" }, body: { title: "Edition 02", slug: "e-02", readUrl: "https://preview.example/e02", purchaseUrl: "https://buy.example/e02", order: 1, flipbookUrl: "https://heyzine.example/e02" } }));
  assert.equal(c.status, 200);
  assert.equal((await call(item.POST, "POST", "/x", { params: { module: "editions", id: c.body.id }, body: { action: "publish" } })).status, 200);
  const list = await liveEditions();
  assert.deepEqual(list.map((e) => e.slug), ["e-02", "e-01"], "display order first");
  for (const e of list) assert.equal(e.flipbookUrl, undefined);
  assert.equal(list[0].readUrl, "https://preview.example/e02");
  assert.equal((await out(await call(create.POST, "POST", "/x", { params: { module: "editions" }, body: { title: "X", slug: "x", readUrl: "javascript:alert(1)" } }))).status, 422);
});

// ── products on Wix Stores ─────────────────────────────────────────────────────────────────────
test("products: visitors 401, editors 403, foreign origin 403 — nothing reaches Wix Stores", async () => {
  assert.equal((await call(products.POST, "POST", "/api/admin/products", { body: PRODUCT })).status, 401);
  as(EDITOR);
  assert.equal((await call(products.POST, "POST", "/api/admin/products", { body: PRODUCT })).status, 403);
  as(ADMIN);
  assert.equal((await call(products.POST, "POST", "/api/admin/products", { body: PRODUCT, headers: { origin: "https://evil.example" } })).status, 403);
  assert.equal((await call(products.POST, "POST", "/api/admin/products", { body: PRODUCT, headers: { "x-mda-admin": "" } })).status, 403);
  assert.equal(calls.length, 0);
});

test("products: admin creates a hidden draft in the real catalog, with stock, category, featured and order", async () => {
  as(ADMIN);
  const r = await out(await call(products.POST, "POST", "/api/admin/products", { body: PRODUCT }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const p = catalog[r.body.id];
  assert.equal(p.visible, false, "Save draft = hidden from the shop");
  assert.deepEqual(p.variantsInfo.variants[0].inventoryItem, { quantity: 40 });
  assert.deepEqual(categoryCalls[0], ["add", { catalogItemId: r.body.id, appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e" }, { categoryIds: ["cat-magazines"], treeReference: { appNamespace: "@wix/stores", treeKey: null } }]);
  const meta = await shopMeta();
  assert.deepEqual(meta, { featured: [r.body.id], order: { [r.body.id]: 1 } });
  assert.ok(db.AuditLog.some((l) => l.entity === "products" && l.action === "create"));
});

test("products: validation errors are readable and nothing is created", async () => {
  as(ADMIN);
  const r = await out(await call(products.POST, "POST", "/x", { body: { ...PRODUCT, price: "free" } }));
  assert.equal(r.status, 422);
  assert.match(r.body.error, /price/i);
  assert.equal(Object.keys(catalog).length, 0);
});

test("products: edit sends the current revision; publish/unpublish toggles visibility; delete cleans up", async () => {
  as(ADMIN);
  const { body } = await out(await call(products.POST, "POST", "/x", { body: PRODUCT }));
  const id = body.id;
  const read = await out(await call(product.GET, "GET", "/x", { params: { id }, headers: { "x-mda-admin": "" } }));
  assert.equal(read.status, 200);
  assert.equal(read.body.product.featured, true);
  const save = await out(await call(product.PUT, "PUT", "/x", { params: { id }, body: { ...read.body.product, price: "30", stockChanged: false } }));
  assert.equal(save.status, 200, JSON.stringify(save.body));
  const upd = calls.find((c) => c[0] === "update")!;
  assert.equal(upd[2].revision, "1");
  assert.equal(upd[2].variantsInfo.variants[0].price.actualPrice.amount, "30");
  assert.equal(upd[2].variantsInfo.variants[0].inventoryItem, undefined, "stock untouched");
  assert.equal((await out(await call(product.POST, "POST", "/x", { params: { id }, body: { action: "publish" } }))).body.visible, true);
  assert.equal(catalog[id].visible, true);
  assert.equal((await call(product.POST, "POST", "/x", { params: { id }, body: { action: "explode" } })).status, 400);
  as(EDITOR);
  assert.equal((await call(product.DELETE, "DELETE", "/x", { params: { id } })).status, 403);
  as(ADMIN);
  assert.equal((await call(product.DELETE, "DELETE", "/x", { params: { id } })).status, 200);
  assert.equal(catalog[id], undefined);
  assert.deepEqual(await shopMeta(), { featured: [], order: {} });
  assert.equal((await call(product.GET, "GET", "/x", { params: { id }, headers: { "x-mda-admin": "" } })).status, 404);
});

// ── uploads ───────────────────────────────────────────────────────────────────────────────────
async function upload(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  const url = new URL(ORIGIN + "/api/admin/media");
  const request = new Request(url, { method: "POST", headers: { origin: ORIGIN, "x-mda-admin": "1" }, body: fd });
  return out(await media.POST!({ request, url, params: {} } as any));
}
test("uploads: executables refused, audio over 20 MB refused, visitors refused", async () => {
  assert.equal((await upload(new File(["x"], "a.mp3", { type: "audio/mpeg" }))).status, 401);
  as(EDITOR);
  assert.equal((await upload(new File(["MZ"], "setup.exe", { type: "application/x-msdownload" }))).status, 415);
  assert.equal((await upload(new File(["<svg onload=alert(1)>"], "x.svg", { type: "image/svg+xml" }))).status, 415, "SVG (can carry script) is refused");
  assert.equal((await upload(new File([new Uint8Array(21 * 1024 * 1024)], "long.mp3", { type: "audio/mpeg" }))).status, 413);
});
