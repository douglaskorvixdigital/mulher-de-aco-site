// Product editor — writes to the site's real Wix Stores catalog through /api/admin/products (the
// server validates everything again and only admins may write). Same publishing language as the
// editorial modules: Save draft (hidden), Publish (visible in the shop), Unpublish, Preview, Delete.
import { useEffect, useState } from "react";
import { adminFetch } from "./api";
import MediaLibrary from "./MediaLibrary";

interface Img { id?: string; url: string }
interface Form {
  id?: string; slug?: string; name: string; description: string; images: Img[]; categoryId: string;
  price: string; salePrice: string; sku: string; stockMode: "status" | "quantity"; inStock: boolean; quantity: number | null;
  ribbon: string; visible: boolean; featured: boolean; order: number | null; simple?: boolean; variantCount?: number;
}
interface Props { product: Form | null; categories: { value: string; label: string }[]; returnTo?: string }

const EMPTY: Form = { name: "", description: "", images: [], categoryId: "", price: "", salePrice: "", sku: "", stockMode: "status", inStock: true, quantity: null, ribbon: "", visible: false, featured: false, order: null };

export default function ProductEditor({ product, categories, returnTo }: Props) {
  const isNew = !product;
  const [f, setF] = useState<Form>(product ?? EMPTY);
  const [visible, setVisible] = useState(!!product?.visible);
  const [stockChanged, setStockChanged] = useState(isNew);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [picker, setPicker] = useState(false);
  const simple = isNew || product?.simple !== false;
  const back = returnTo || "/admin/shop";

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("saved")) setMsg({ kind: "ok", text: "Draft saved in Wix Stores. It stays hidden from the shop until you publish it." });
    if (p.get("published")) setMsg({ kind: "ok", text: "Published — the product is now in the shop." });
  }, []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((cur) => ({ ...cur, [k]: v }));
    if (k === "stockMode" || k === "inStock" || k === "quantity") setStockChanged(true);
    setDirty(true); setMsg(null);
  };
  const body = (vis: boolean) => ({ ...f, visible: vis, stockChanged });

  const save = async (publish?: boolean) => {
    const vis = publish ?? visible;
    setBusy(publish ? "publish" : "save"); setMsg(null);
    try {
      if (isNew) {
        const { id } = await adminFetch<{ id: string }>("/api/admin/products", { method: "POST", json: body(vis) });
        setDirty(false);
        const q = new URLSearchParams({ [vis ? "published" : "saved"]: "1", ...(returnTo ? { return: returnTo } : {}) });
        location.replace(`/admin/shop/${id}?${q}`);
        return;
      }
      const res = await adminFetch<{ visible: boolean; slug?: string }>(`/api/admin/products/${product!.id}`, { method: "PUT", json: body(vis) });
      setVisible(res.visible); setDirty(false); setStockChanged(false);
      if (res.slug) setF((cur) => ({ ...cur, slug: res.slug }));
      setMsg({ kind: "ok", text: res.visible ? "Saved — the changes are live in the shop." : "Draft saved." });
    } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const toggle = async (action: "publish" | "unpublish") => {
    if (action === "unpublish" && !confirm("Unpublish this product? It disappears from the shop (orders already placed are kept).")) return;
    if (action === "publish" && !confirm(`Publish “${f.name}”? It will be visible and on sale in the shop.`)) return;
    if (dirty) return save(action === "publish");
    setBusy(action); setMsg(null);
    try {
      const res = await adminFetch<{ visible: boolean }>(`/api/admin/products/${product!.id}`, { method: "POST", json: { action } });
      setVisible(res.visible);
      setMsg({ kind: "ok", text: res.visible ? "Published — the product is now in the shop." : "Unpublished — the product is hidden from the shop." });
    } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const remove = async () => {
    if (!confirm(`Delete “${f.name}” from Wix Stores permanently? This can't be undone. Past orders keep their details.`)) return;
    setBusy("delete");
    try { await adminFetch(`/api/admin/products/${product!.id}`, { method: "DELETE" }); setDirty(false); location.replace("/admin/shop"); }
    catch (e) { setMsg({ kind: "err", text: (e as Error).message }); setBusy(""); }
  };

  const cancel = () => { if (dirty && !confirm("Leave without saving? Your changes will be lost.")) return; setDirty(false); location.href = back; };
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= f.images.length) return; const n = [...f.images]; [n[i], n[j]] = [n[j], n[i]]; set("images", n); };
  const previewHref = f.slug ? `/products/${f.slug}${visible ? "" : "?preview=1"}` : "";

  return (
    <form className="pe" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <div className="ee-bar">
        <span className={`badge ${visible ? "b-published" : "b-draft"}`}>{visible ? "Published" : "Draft (hidden)"}</span>
        {dirty && <span className="muted">Unsaved changes</span>}
        <span className="ee-spacer" />
        <button type="button" className="btn btn-quiet" onClick={cancel} disabled={!!busy}>Cancel</button>
        {previewHref ? <a className="btn btn-quiet" href={previewHref} target="_blank" rel="noopener">Preview ↗</a> : <span className="muted ee-hint">Save a draft to preview it</span>}
        <button type="submit" className="btn btn-royal" disabled={!!busy}>{busy === "save" ? "Saving…" : visible ? "Save" : "Save draft"}</button>
        {(isNew || !visible) && <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => (isNew ? confirm(`Publish “${f.name || "this product"}”? It will be visible and on sale in the shop.`) && save(true) : toggle("publish"))}>{busy === "publish" ? "Publishing…" : "Publish"}</button>}
        {!isNew && visible && <button type="button" className="btn btn-line" disabled={!!busy} onClick={() => toggle("unpublish")}>Unpublish</button>}
      </div>
      {msg && <p className={`notice ${msg.kind === "ok" ? "notice-ok" : "notice-err"}`} role={msg.kind === "err" ? "alert" : "status"}>{msg.text}</p>}
      {!simple && <p className="notice notice-info">This product has {product?.variantCount} variants (for example sizes or colours). Name, description, images, category, ribbon and visibility are edited here; prices, stock and options of each variant are edited in Wix Stores.</p>}

      <div className="ee-grid">
        <div className="ee-main">
          <label className="field" htmlFor="p-name"><span>Product name <span aria-hidden="true">*</span></span><input id="p-name" className="ee-title" value={f.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></label>
          <label className="field" htmlFor="p-desc"><span>Product description</span><textarea id="p-desc" rows={8} value={f.description} onChange={(e) => set("description", e.target.value)} aria-describedby="p-desc-h" /><small id="p-desc-h">Leave a blank line between paragraphs. Also used as the description in search results.</small></label>
          <div className="field">
            <span>Product images</span>
            {f.images.length === 0 ? <p className="muted ee-noimg">No images yet. The first image is the main one.</p> : (
              <ul className="ee-gal">
                {f.images.map((img, i) => (
                  <li key={(img.id ?? img.url) + i}>
                    {img.url ? <img src={img.url} alt="" /> : <span className="muted">Image</span>}
                    {i === 0 && <small className="muted">Main image</small>}
                    <div className="ee-gal-tools">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move image ${i + 1} earlier`}>←</button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === f.images.length - 1} aria-label={`Move image ${i + 1} later`}>→</button>
                      <button type="button" onClick={() => set("images", f.images.filter((_, j) => j !== i))} aria-label={`Remove image ${i + 1}`}>✕</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="row-gap"><button type="button" className="btn btn-quiet btn-sm" onClick={() => setPicker(true)}>+ Upload or choose image</button></div>
          </div>
        </div>
        <aside className="ee-side">
          {!isNew && <section className="card ee-flow" aria-label="Danger zone"><button type="button" className="ee-del" disabled={!!busy} onClick={remove}>Delete product permanently</button></section>}
          <section className="card ee-meta" aria-label="Price and stock">
            <label className="field" htmlFor="p-price"><span>Price (store currency) *</span><input id="p-price" inputMode="decimal" placeholder="25.00" value={f.price} disabled={!simple} onChange={(e) => set("price", e.target.value)} /></label>
            <label className="field" htmlFor="p-sale"><span>Sale price</span><input id="p-sale" inputMode="decimal" placeholder="Optional" value={f.salePrice} disabled={!simple} onChange={(e) => set("salePrice", e.target.value)} aria-describedby="p-sale-h" /><small id="p-sale-h">When set, the shop shows the regular price crossed out.</small></label>
            <label className="field" htmlFor="p-sku"><span>SKU</span><input id="p-sku" value={f.sku} maxLength={40} disabled={!simple} onChange={(e) => set("sku", e.target.value)} /></label>
            <fieldset className="pe-stock" disabled={!simple}>
              <legend>Inventory</legend>
              <label className="check"><input type="radio" name="stockMode" checked={f.stockMode === "status"} onChange={() => set("stockMode", "status")} /><span>In stock / out of stock</span></label>
              {f.stockMode === "status" && <label className="check pe-sub"><input type="checkbox" checked={f.inStock} onChange={(e) => set("inStock", e.target.checked)} /><span>Available to buy</span></label>}
              <label className="check"><input type="radio" name="stockMode" checked={f.stockMode === "quantity"} onChange={() => set("stockMode", "quantity")} /><span>Track quantity</span></label>
              {f.stockMode === "quantity" && <label className="field pe-sub" htmlFor="p-qty"><span>Units in stock</span><input id="p-qty" type="number" min={0} step={1} value={f.quantity ?? ""} onChange={(e) => set("quantity", e.target.value === "" ? null : Number(e.target.value))} /></label>}
              {!isNew && !stockChanged && <small className="muted">Stock is only changed if you edit it here.</small>}
            </fieldset>
          </section>
          <section className="card ee-meta" aria-label="Organisation">
            <label className="field" htmlFor="p-cat"><span>Product category</span><select id="p-cat" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}><option value="">—</option>{categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
            <label className="field" htmlFor="p-rib"><span>Ribbon</span><input id="p-rib" value={f.ribbon} maxLength={30} placeholder="For example: New" onChange={(e) => set("ribbon", e.target.value)} /></label>
            <label className="check ee-check"><input type="checkbox" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} /><span>Featured product<br /><small className="muted">Shown first in the shop.</small></span></label>
            <label className="field" htmlFor="p-ord"><span>Display order</span><input id="p-ord" type="number" value={f.order ?? ""} onChange={(e) => set("order", e.target.value === "" ? null : Number(e.target.value))} aria-describedby="p-ord-h" /><small id="p-ord-h">Lower numbers appear first in the shop.</small></label>
            {f.slug && <p className="muted ee-small">Product link: <a href={`/products/${f.slug}`} target="_blank" rel="noopener">/products/{f.slug}</a></p>}
          </section>
        </aside>
      </div>
      {picker && (
        <div className="ee-modal" role="dialog" aria-modal="true" aria-label="Choose an image" onClick={(e) => { if (e.target === e.currentTarget) setPicker(false); }}>
          <div className="ee-modal-box"><MediaLibrary onPick={(file) => { set("images", [...f.images, { url: file.url }]); setPicker(false); }} onClose={() => setPicker(false)} /></div>
        </div>
      )}
      <style>{CSS}</style>
    </form>
  );
}

const CSS = `
.ee-bar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 0; margin-bottom: 12px; background: #F5F7FC; border-bottom: 1px solid var(--color-border); }
.ee-spacer { flex: 1; }
.ee-hint, .ee-small { font-size: 13px; margin: 0; }
.ee-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.ee-main { display: grid; gap: 20px; padding: 24px; background: #fff; border: 1px solid var(--color-border); border-radius: 8px; min-width: 0; }
.ee-side { display: grid; gap: 16px; position: sticky; top: 64px; }
.ee-meta, .ee-flow { display: grid; gap: 14px; }
.ee-del { justify-self: start; background: none; border: 0; padding: 4px 0; color: var(--color-destructive); font: inherit; font-size: 13px; text-decoration: underline; cursor: pointer; }
.ee-title { font-family: var(--font-display) !important; font-size: 26px !important; }
.ee-check { align-items: flex-start; }
.ee-noimg { margin: 0; font-size: 13px; }
.ee-gal { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
.ee-gal li { display: grid; gap: 4px; }
.ee-gal img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; background: #EEF4FF; }
.ee-gal-tools { display: flex; gap: 4px; }
.ee-gal-tools button { min-width: 32px; height: 32px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; cursor: pointer; }
.pe-stock { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; }
.pe-stock legend { padding: 0; margin-bottom: 6px; font-weight: 600; font-size: 14px; }
.pe-sub { margin-left: 26px; }
.ee-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(11, 31, 77, .55); }
.ee-modal-box { width: min(100%, 980px); max-height: 86vh; overflow: auto; padding: 20px; background: #F5F7FC; border-radius: 10px; }
@media (max-width: 1100px) { .ee-grid { grid-template-columns: 1fr; } .ee-side { position: static; } }
@media (max-width: 640px) { .ee-main { padding: 16px; } .ee-bar .btn { flex: 1 1 auto; } }
`;
