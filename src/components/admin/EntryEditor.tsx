// Module-specific editor: the form is built from the module's field list (src/lib/modules.ts), so a
// story gets a block editor, an event gets dates and time zones, a profile gets the approval tick.
// The workflow buttons shown depend on the role, and the server re-checks every action.
import { useEffect, useMemo, useState } from "react";
import type { Field, Module, Status } from "../../lib/modules";
import { STATUS_LABEL, slugify } from "../../lib/modules";
import { adminFetch } from "./api";
import MediaLibrary from "./MediaLibrary";

type Block = { t: string; text?: string; cite?: string; src?: string; alt?: string; caption?: string; credit?: string };
interface Props {
  module: Module;
  item: Record<string, any> | null;
  role: "admin" | "editor";
  categories: { value: string; label: string }[];
  previews?: Record<string, string>;
}

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const toInput = (f: Field, v: any) => {
  if (v == null) return f.type === "boolean" ? false : f.type === "blocks" ? [] : f.type === "list" ? "" : "";
  if (f.type === "blocks") return (v.blocks ?? v ?? []) as Block[];
  if (f.type === "list") return Array.isArray(v) ? v.join("\n") : String(v);
  if (f.type === "datetime") { const d = new Date(v); return isNaN(d.getTime()) ? "" : localInput(d); }
  if (f.type === "date") return String(v).slice(0, 10);
  return v;
};

export default function EntryEditor({ module: m, item, role, categories, previews = {} }: Props) {
  const isNew = !item;
  const fields = useMemo(() => m.fields.map((f) => (f.key === "category" && m.id === "stories" ? { ...f, options: [{ value: "", label: "—" }, ...categories] } : f)), [m, categories]);
  const initial = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, toInput(f, item?.[f.key])])), [fields, item]);
  const [values, setValues] = useState<Record<string, any>>(initial);
  const [status, setStatus] = useState<Status>((item?.status as Status) || (isNew ? "draft" : "published"));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [slugTouched, setSlugTouched] = useState(!!item?.slug);
  const [scheduleAt, setScheduleAt] = useState(() => { const v = item?.[m.dateField ?? ""]; const d = v ? new Date(v) : null; return d && !isNaN(d.getTime()) && d.getTime() > Date.now() ? localInput(d) : ""; });
  const isAdmin = role === "admin";
  const live = status === "published" || status === "scheduled";
  const locked = live && !isAdmin;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k: string, v: any) => {
    setValues((cur) => {
      const next = { ...cur, [k]: v };
      if (k === m.titleField && !slugTouched && "slug" in cur) next.slug = slugify(String(v));
      return next;
    });
    setDirty(true);
    setMsg(null);
  };

  const payload = () => {
    const out: Record<string, any> = {};
    for (const f of fields) out[f.key] = f.type === "blocks" ? { blocks: values[f.key] } : f.type === "datetime" && values[f.key] ? new Date(values[f.key]).toISOString() : values[f.key];
    return out;
  };

  const save = async (): Promise<string | null> => {
    setBusy("save"); setMsg(null);
    try {
      if (isNew) {
        const { id } = await adminFetch<{ id: string }>(`/api/admin/items/${m.id}`, { method: "POST", json: payload() });
        setDirty(false);
        location.replace(`/admin/${m.id}/${id}?saved=1`);
        return id;
      }
      await adminFetch(`/api/admin/items/${m.id}/${item!._id}`, { method: "PUT", json: payload() });
      setDirty(false);
      setMsg({ kind: "ok", text: "Saved." });
      return item!._id;
    } catch (e) {
      setMsg({ kind: "err", text: (e as Error).message });
      return null;
    } finally { setBusy(""); }
  };

  const act = async (action: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    if (dirty) { const ok = await save(); if (!ok) return; }
    setBusy(action); setMsg(null);
    try {
      const res = await adminFetch<{ status: Status }>(`/api/admin/items/${m.id}/${item!._id}`, { method: "POST", json: { action, at: action === "schedule" ? new Date(scheduleAt).toISOString() : undefined } });
      setStatus(res.status);
      setMsg({ kind: "ok", text: `Done — this ${m.singular} is now ${STATUS_LABEL[res.status].toLowerCase()}.` });
    } catch (e) { setMsg({ kind: "err", text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const remove = async () => {
    if (!confirm(`Delete “${values[m.titleField]}” permanently? This can't be undone.`)) return;
    setBusy("delete");
    try { await adminFetch(`/api/admin/items/${m.id}/${item!._id}`, { method: "DELETE" }); setDirty(false); location.replace(`/admin/${m.id}`); }
    catch (e) { setMsg({ kind: "err", text: (e as Error).message }); setBusy(""); }
  };

  useEffect(() => { if (new URLSearchParams(location.search).get("saved")) setMsg({ kind: "ok", text: `Draft created. Keep writing — save when you're ready.` }); }, []);

  const main = fields.filter((f) => !f.side);
  const side = fields.filter((f) => f.side);
  const previewHref = item?.slug ? `${m.publicPath}/${item.slug}?preview=1` : "";

  return (
    <form className="ee" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <div className="ee-bar">
        <span className={`badge b-${status}`}>{STATUS_LABEL[status] ?? status}</span>
        {dirty && <span className="muted">Unsaved changes</span>}
        <span className="ee-spacer" />
        {previewHref && <a className="btn btn-quiet" href={previewHref} target="_blank" rel="noopener">Preview ↗</a>}
        <button type="submit" className="btn btn-royal" disabled={!!busy || locked}>{busy === "save" ? "Saving…" : isNew ? "Create draft" : "Save"}</button>
      </div>
      {msg && <p className={`notice ${msg.kind === "ok" ? "notice-ok" : "notice-err"}`} role={msg.kind === "err" ? "alert" : "status"}>{msg.text}</p>}
      {locked && <p className="notice notice-info">This {m.singular} is live. Only an administrator can change it. You can still read it here.</p>}

      <div className="ee-grid">
        <div className="ee-main">
          {main.map((f) => <FieldInput key={f.key} f={f} value={values[f.key]} preview={values[f.key] === initial[f.key] ? previews[f.key] : undefined} onChange={(v) => set(f.key, v)} disabled={locked} />)}
        </div>
        <aside className="ee-side">
          {!isNew && (
            <section className="card ee-flow" aria-label="Publishing">
              <h2>Publishing</h2>
              {status === "draft" && !isAdmin && <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => act("submit")}>Submit for approval</button>}
              {(status === "draft" || status === "unpublished") && isAdmin && <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => act("publish", `Publish “${values[m.titleField]}” now? It will be visible to everyone.`)}>Publish now</button>}
              {status === "pending" && isAdmin && <>
                <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => act("publish", `Approve and publish “${values[m.titleField]}” now?`)}>Approve &amp; publish</button>
                <button type="button" className="btn btn-quiet" disabled={!!busy} onClick={() => act("return")}>Send back for changes</button>
              </>}
              {status === "pending" && !isAdmin && <p className="muted">Waiting for an administrator to approve.</p>}
              {isAdmin && m.dateField && ["draft", "pending", "unpublished"].includes(status) && (
                <div className="ee-sched">
                  <label className="field"><span>Schedule for</span><input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} /></label>
                  <button type="button" className="btn btn-line" disabled={!!busy || !scheduleAt} onClick={() => act("schedule")}>Schedule</button>
                </div>
              )}
              {live && isAdmin && <button type="button" className="btn btn-line" disabled={!!busy} onClick={() => act("unpublish", "Take this offline? Readers will no longer see it.")}>Unpublish</button>}
              {isAdmin && status !== "archived" && <button type="button" className="btn btn-quiet" disabled={!!busy} onClick={() => act("archive", "Archive this item? It will be hidden and kept for the record.")}>Archive</button>}
              {isAdmin && status === "archived" && <button type="button" className="btn btn-quiet" disabled={!!busy} onClick={() => act("restore")}>Restore as draft</button>}
              {isAdmin && !live && <button type="button" className="ee-del" disabled={!!busy} onClick={remove}>Delete permanently</button>}
              {busy && busy !== "save" && <p className="muted" aria-live="polite">Working…</p>}
            </section>
          )}
          <section className="card ee-meta" aria-label="Details">
            {side.map((f) => <FieldInput key={f.key} f={f} value={values[f.key]} preview={values[f.key] === initial[f.key] ? previews[f.key] : undefined} onChange={(v) => { if (f.key === "slug") setSlugTouched(true); set(f.key, v); }} disabled={locked} />)}
          </section>
        </aside>
      </div>
      <style>{CSS}</style>
    </form>
  );
}

function FieldInput({ f, value, onChange, disabled, preview }: { f: Field; value: any; onChange: (v: any) => void; disabled?: boolean; preview?: string }) {
  const id = `f-${f.key}`;
  const label = <span>{f.label}{f.required && <span aria-hidden="true"> *</span>}</span>;
  const help = f.help && <small id={`${id}-h`}>{f.help}</small>;
  const common = { id, disabled, "aria-describedby": f.help ? `${id}-h` : undefined } as const;
  const counter = f.max && typeof value === "string" ? <small className={value.length > f.max ? "ee-over" : ""}>{value.length}/{f.max}</small> : null;
  switch (f.type) {
    case "blocks": return <div className="field"><span>{f.label}{f.required && " *"}</span>{help}<BlocksEditor blocks={value ?? []} onChange={onChange} disabled={disabled} /></div>;
    case "textarea": return <label className="field" htmlFor={id}>{label}<textarea {...common} value={value ?? ""} rows={f.side ? 3 : 5} onChange={(e) => onChange(e.target.value)} />{help}{counter}</label>;
    case "list": return <label className="field" htmlFor={id}>{label}<textarea {...common} value={value ?? ""} rows={3} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "boolean": return <label className="check ee-check"><input type="checkbox" {...common} checked={!!value} onChange={(e) => onChange(e.target.checked)} /><span>{f.label}{f.help && <><br /><small className="muted">{f.help}</small></>}</span></label>;
    case "select": return <label className="field" htmlFor={id}>{label}<select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>{(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{help}</label>;
    case "image": return <ImageField f={f} value={value} preview={preview} onChange={onChange} disabled={disabled} />;
    case "number": return <label className="field" htmlFor={id}>{label}<input type="number" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "date": return <label className="field" htmlFor={id}>{label}<input type="date" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "datetime": return <label className="field" htmlFor={id}>{label}<input type="datetime-local" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "time": return <label className="field" htmlFor={id}>{label}<input type="time" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "url": return <label className="field" htmlFor={id}>{label}<input type="url" inputMode="url" placeholder="https://" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    default: return <label className="field" htmlFor={id}>{label}<input type="text" {...common} className={f.key === "title" || f.key === "name" ? "ee-title" : undefined} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}{counter}</label>;
  }
}

function ImageField({ f, value, onChange, disabled, preview }: { f: Field; value: any; onChange: (v: any) => void; disabled?: boolean; preview?: string }) {
  const [open, setOpen] = useState(false);
  const src = preview || (typeof value === "string" && value.startsWith("http") ? value : "");
  return (
    <div className="field">
      <span>{f.label}</span>
      {value ? (
        <div className="ee-img">{src ? <img src={src} alt="" /> : <span className="muted">Image set (Wix media)</span>}</div>
      ) : <p className="muted ee-noimg">No image.</p>}
      <div className="row-gap">
        <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setOpen(true)}>{value ? "Replace" : "Choose image"}</button>
        {value && <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => onChange("")}>Remove</button>}
      </div>
      {f.help && <small>{f.help}</small>}
      {open && (
        <div className="ee-modal" role="dialog" aria-modal="true" aria-label="Choose an image">
          <div className="ee-modal-box"><MediaLibrary onPick={(file) => { onChange(file.url); setOpen(false); }} onClose={() => setOpen(false)} /></div>
        </div>
      )}
    </div>
  );
}

const BLOCK_TYPES = [
  { t: "p", label: "Paragraph" },
  { t: "h2", label: "Heading" },
  { t: "quote", label: "Quote" },
  { t: "image", label: "Image" },
  { t: "hr", label: "Divider" },
];

function BlocksEditor({ blocks, onChange, disabled }: { blocks: Block[]; onChange: (b: Block[]) => void; disabled?: boolean }) {
  const [picker, setPicker] = useState<number | null>(null);
  const upd = (i: number, patch: Partial<Block>) => onChange(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const add = (t: string, at = blocks.length) => { const b: Block = t === "hr" ? { t } : t === "image" ? { t, src: "", alt: "", caption: "", credit: "" } : { t, text: "" }; const n = [...blocks]; n.splice(at, 0, b); onChange(n); if (t === "image") setPicker(at); };
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= blocks.length) return; const n = [...blocks]; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const del = (i: number) => { const b = blocks[i]; if ((b.text || b.src) && !confirm("Remove this block?")) return; onChange(blocks.filter((_, j) => j !== i)); };
  const paste = (i: number, e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\n\n") && !text.includes("\r\n\r\n")) return;
    e.preventDefault();
    const parts = text.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
    const n = [...blocks];
    n.splice(i, 1, { ...n[i], text: (n[i].text ? n[i].text + " " : "") + parts[0] }, ...parts.slice(1).map((p) => ({ t: "p", text: p })));
    onChange(n);
  };
  return (
    <div className="be">
      {blocks.length === 0 && <p className="muted">Start writing — add a paragraph below. Pasting text with blank lines between paragraphs creates one block per paragraph.</p>}
      {blocks.map((b, i) => (
        <div className={`be-b be-${b.t}`} key={i}>
          <div className="be-tools">
            <span className="be-kind">{BLOCK_TYPES.find((x) => x.t === b.t)?.label ?? b.t}</span>
            <button type="button" onClick={() => move(i, -1)} disabled={disabled || i === 0} aria-label="Move up">↑</button>
            <button type="button" onClick={() => move(i, 1)} disabled={disabled || i === blocks.length - 1} aria-label="Move down">↓</button>
            <button type="button" onClick={() => del(i)} disabled={disabled} aria-label="Remove block">✕</button>
          </div>
          {(b.t === "p" || b.t === "h2" || b.t === "h3") && <textarea className="be-text" disabled={disabled} rows={b.t === "p" ? Math.min(12, Math.max(3, Math.ceil((b.text?.length ?? 0) / 90))) : 1} value={b.text ?? ""} onPaste={(e) => paste(i, e)} onChange={(e) => upd(i, { text: e.target.value })} aria-label={b.t === "p" ? `Paragraph ${i + 1}` : "Heading"} />}
          {b.t === "quote" && <>
            <textarea className="be-text be-quote" disabled={disabled} rows={2} value={b.text ?? ""} onChange={(e) => upd(i, { text: e.target.value })} aria-label="Quote" />
            <input className="input" disabled={disabled} placeholder="Who said it (only if confirmed)" value={b.cite ?? ""} onChange={(e) => upd(i, { cite: e.target.value })} aria-label="Quote attribution" />
          </>}
          {b.t === "image" && (
            <div className="be-image">
              {b.src ? <img src={b.src} alt="" /> : <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPicker(i)}>Choose image</button>}
              {b.src && <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPicker(i)}>Replace</button>}
              <input className="input" disabled={disabled} placeholder="Alt text — describe the image" value={b.alt ?? ""} onChange={(e) => upd(i, { alt: e.target.value })} aria-label="Alt text" />
              <input className="input" disabled={disabled} placeholder="Caption" value={b.caption ?? ""} onChange={(e) => upd(i, { caption: e.target.value })} aria-label="Caption" />
              <input className="input" disabled={disabled} placeholder="Credit (photographer or source)" value={b.credit ?? ""} onChange={(e) => upd(i, { credit: e.target.value })} aria-label="Credit" />
            </div>
          )}
          {b.t === "hr" && <hr />}
        </div>
      ))}
      <div className="be-add" role="group" aria-label="Add a block">
        {BLOCK_TYPES.map((x) => <button type="button" key={x.t} className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => add(x.t)}>+ {x.label}</button>)}
      </div>
      <p className="muted be-help">Formatting: **bold**, *italic*, [link text](https://example.com)</p>
      {picker !== null && (
        <div className="ee-modal" role="dialog" aria-modal="true" aria-label="Choose an image">
          <div className="ee-modal-box"><MediaLibrary onPick={(f) => { upd(picker, { src: f.url }); setPicker(null); }} onClose={() => setPicker(null)} /></div>
        </div>
      )}
    </div>
  );
}

const CSS = `
.ee-bar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 0; margin-bottom: 12px; background: #F5F7FC; border-bottom: 1px solid var(--color-border); }
.ee-spacer { flex: 1; }
.ee-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.ee-main { display: grid; gap: 20px; padding: 24px; background: #fff; border: 1px solid var(--color-border); border-radius: 8px; }
.ee-side { display: grid; gap: 16px; position: sticky; top: 64px; }
.ee-meta { display: grid; gap: 16px; }
.ee-flow { display: grid; gap: 10px; }
.ee-flow h2 { margin: 0; font-family: var(--font-sans); font-size: 15px; font-weight: 700; }
.ee-sched { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--color-border); }
.ee-del { justify-self: start; background: none; border: 0; padding: 4px 0; color: var(--color-destructive); font: inherit; font-size: 13px; text-decoration: underline; cursor: pointer; }
.ee-title { font-family: var(--font-display) !important; font-size: 26px !important; }
.ee-over { color: var(--color-destructive); font-weight: 600; }
.ee-check { align-items: flex-start; }
.ee-img img { max-width: 100%; max-height: 220px; border-radius: 4px; display: block; }
.ee-noimg { margin: 0; font-size: 13px; }
.ee-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(11, 31, 77, .55); }
.ee-modal-box { width: min(100%, 980px); max-height: 86vh; overflow: auto; padding: 20px; background: #F5F7FC; border-radius: 10px; }
.be { display: grid; gap: 10px; }
.be-b { position: relative; padding: 10px 12px 12px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; }
.be-b:focus-within { border-color: var(--color-royal); }
.be-tools { display: flex; gap: 4px; align-items: center; margin-bottom: 6px; }
.be-kind { flex: 1; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--color-muted-foreground); }
.be-tools button { width: 28px; height: 28px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; cursor: pointer; }
.be-text { width: 100%; border: 0; resize: vertical; font: 18px/1.65 var(--font-serif); color: var(--color-ink); background: transparent; }
.be-text:focus { outline: none; }
.be-h2 .be-text { font: 26px/1.2 var(--font-display); }
.be-quote { font: italic 22px/1.4 var(--font-display) !important; }
.be-image { display: grid; gap: 8px; }
.be-image img { max-width: 100%; max-height: 280px; border-radius: 4px; }
.be-add { display: flex; flex-wrap: wrap; gap: 6px; }
.be-help { font-size: 12px; margin: 0; }
@media (max-width: 1100px) { .ee-grid { grid-template-columns: 1fr; } .ee-side { position: static; } }
`;
