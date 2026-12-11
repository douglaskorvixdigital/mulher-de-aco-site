// Module-specific editor: the form is built from the module's field list (src/lib/modules.ts), so an
// article gets the rich-text editor, an event gets dates and time zones, a podcast gets its audio.
// The workflow buttons shown depend on the role, and the server re-checks every action.
import { useEffect, useMemo, useRef, useState, Fragment } from "react";
import type { Field, Module, Status } from "../../lib/modules";
import { STATUS_LABEL, slugify } from "../../lib/modules";
import { renderBlocks, alignOf } from "../../lib/blocks";
import { adminFetch } from "./api";
import MediaLibrary from "./MediaLibrary";

type Block = { t: string; text?: string; cite?: string; src?: string; alt?: string; caption?: string; credit?: string; items?: string[]; align?: "full" | "left" | "right"; title?: string; photos?: { src: string; alt?: string; caption?: string; credit?: string }[] };
interface Props {
  module: Module;
  item: Record<string, any> | null;
  role: "admin" | "editor";
  categories: { value: string; label: string }[];
  previews?: Record<string, string>;
  /** Public page Maria came from ("Add new …" on the site); where Cancel and Back lead. */
  returnTo?: string;
}

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const toInput = (f: Field, v: any) => {
  if (v == null) return f.type === "boolean" ? false : f.type === "blocks" || f.type === "images" ? [] : "";
  if (f.type === "blocks") return (v.blocks ?? v ?? []) as Block[];
  if (f.type === "images") return (Array.isArray(v) ? v : String(v).split("\n")).filter(Boolean);
  if (f.type === "list") return Array.isArray(v) ? v.join("\n") : String(v);
  if (f.type === "datetime") { const d = new Date(v); return isNaN(d.getTime()) ? "" : localInput(d); }
  if (f.type === "date") return String(v).slice(0, 10);
  return v;
};
const withReturn = (path: string, returnTo?: string) => (returnTo ? `${path}${path.includes("?") ? "&" : "?"}return=${encodeURIComponent(returnTo)}` : path);

export default function EntryEditor({ module: m, item, role, categories, previews = {}, returnTo }: Props) {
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
  const back = returnTo || `/admin/${m.id}`;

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

  /** Create (new) or save (existing). With publishAfter, a new item is created and published in one go. */
  const save = async (publishAfter = false): Promise<string | null> => {
    setBusy(publishAfter ? "publish" : "save"); setMsg(null);
    try {
      if (isNew) {
        const { id } = await adminFetch<{ id: string }>(`/api/admin/items/${m.id}`, { method: "POST", json: payload() });
        setDirty(false);
        let done = "saved=1";
        if (publishAfter) {
          try { await adminFetch(`/api/admin/items/${m.id}/${id}`, { method: "POST", json: { action: "publish" } }); done = "published=1"; }
          catch (e) { done = `publishError=${encodeURIComponent((e as Error).message)}`; }
        }
        location.replace(withReturn(`/admin/${m.id}/${id}?${done}`, returnTo));
        return id;
      }
      await adminFetch(`/api/admin/items/${m.id}/${item!._id}`, { method: "PUT", json: payload() });
      setDirty(false);
      setMsg({ kind: "ok", text: live ? "Saved — the changes are live." : "Draft saved." });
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
    try { await adminFetch(`/api/admin/items/${m.id}/${item!._id}`, { method: "DELETE" }); setDirty(false); location.replace(back); }
    catch (e) { setMsg({ kind: "err", text: (e as Error).message }); setBusy(""); }
  };

  const cancel = () => { if (dirty && !confirm("Leave without saving? Your changes will be lost.")) return; setDirty(false); location.href = back; };

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("saved")) setMsg({ kind: "ok", text: `Draft created. Keep writing — save when you're ready.` });
    if (p.get("published")) setMsg({ kind: "ok", text: `Published — this ${m.singular} is now on the site.` });
    if (p.get("publishError")) setMsg({ kind: "err", text: `The draft was saved, but it could not be published: ${p.get("publishError")}` });
  }, []);

  const main = fields.filter((f) => !f.side);
  const side = fields.filter((f) => f.side);
  const previewHref = item?.slug ? `${m.publicPath}/${item.slug}?preview=1` : "";

  return (
    <form className="ee" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <div className="ee-bar">
        <span className={`badge b-${status}`}>{STATUS_LABEL[status] ?? status}</span>
        {dirty && <span className="muted">Unsaved changes</span>}
        <span className="ee-spacer" />
        <button type="button" className="btn btn-quiet" onClick={cancel} disabled={!!busy}>Cancel</button>
        {previewHref ? <a className="btn btn-quiet" href={previewHref} target="_blank" rel="noopener">Preview ↗</a> : <span className="muted ee-hint">Save a draft to preview it</span>}
        <button type="submit" className="btn btn-royal" disabled={!!busy || locked}>{busy === "save" ? "Saving…" : live ? "Save" : "Save draft"}</button>
        {isNew && isAdmin && <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => { if (confirm(`Publish “${values[m.titleField] || "this " + m.singular}” now? It will be visible to everyone.`)) save(true); }}>{busy === "publish" ? "Publishing…" : "Publish"}</button>}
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
              {(status === "draft" || status === "unpublished") && isAdmin && <button type="button" className="btn btn-gold" disabled={!!busy} onClick={() => act("publish", `Publish “${values[m.titleField]}” now? It will be visible to everyone.`)}>Publish</button>}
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
              {live && isAdmin && <button type="button" className="btn btn-line" disabled={!!busy} onClick={() => act("unpublish", "Unpublish this? Readers will no longer see it.")}>Unpublish</button>}
              {isAdmin && status !== "archived" && <button type="button" className="btn btn-quiet" disabled={!!busy} onClick={() => act("archive", "Archive this item? It will be hidden and kept for the record.")}>Archive</button>}
              {isAdmin && status === "archived" && <button type="button" className="btn btn-quiet" disabled={!!busy} onClick={() => act("restore")}>Restore as draft</button>}
              {isAdmin && !live && <button type="button" className="ee-del" disabled={!!busy} onClick={remove}>Delete permanently</button>}
              {isAdmin && live && <p className="muted ee-small">To delete it, unpublish it first.</p>}
              {busy && busy !== "save" && <p className="muted" aria-live="polite">Working…</p>}
            </section>
          )}
          {isNew && <p className="card muted ee-small">{isAdmin ? "Save a draft to keep working on it privately, or publish it right away." : "Save a draft, then submit it for approval."}</p>}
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
    case "blocks": return <div className="field"><span>{f.label}{f.required && " *"}</span>{help}<RichEditor blocks={value ?? []} onChange={onChange} disabled={disabled} /></div>;
    case "textarea": return <label className="field" htmlFor={id}>{label}<textarea {...common} value={value ?? ""} rows={f.side ? 3 : 5} onChange={(e) => onChange(e.target.value)} />{help}{counter}</label>;
    case "list": return <label className="field" htmlFor={id}>{label}<textarea {...common} value={value ?? ""} rows={3} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "boolean": return <label className="check ee-check"><input type="checkbox" {...common} checked={!!value} onChange={(e) => onChange(e.target.checked)} /><span>{f.label}{f.help && <><br /><small className="muted">{f.help}</small></>}</span></label>;
    case "select": return <label className="field" htmlFor={id}>{label}<select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>{(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{help}</label>;
    case "image": return <ImageField f={f} value={value} preview={preview} onChange={onChange} disabled={disabled} />;
    case "images": return <GalleryField f={f} value={value ?? []} onChange={onChange} disabled={disabled} />;
    case "media": return <MediaField f={f} value={value} onChange={onChange} disabled={disabled} />;
    case "number": return <label className="field" htmlFor={id}>{label}<input type="number" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "date": return <label className="field" htmlFor={id}>{label}<input type="date" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "datetime": return <label className="field" htmlFor={id}>{label}<input type="datetime-local" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "time": return <label className="field" htmlFor={id}>{label}<input type="time" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    case "url": return <label className="field" htmlFor={id}>{label}<input type="url" inputMode="url" placeholder="https://" {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}</label>;
    default: return <label className="field" htmlFor={id}>{label}<input type="text" {...common} className={f.key === "title" || f.key === "name" ? "ee-title" : undefined} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />{help}{counter}</label>;
  }
}

function Picker({ kind = "image", onPick, onClose }: { kind?: "image" | "audio"; onPick: (url: string) => void; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="ee-modal" role="dialog" aria-modal="true" aria-label={kind === "audio" ? "Choose an audio file" : "Choose an image"} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ee-modal-box"><MediaLibrary kind={kind} onPick={(file) => onPick(kind === "image" && file.width && file.height && !file.url.includes("#") ? `${file.url}#originWidth=${file.width}&originHeight=${file.height}` : file.url)} onClose={onClose} /></div>
    </div>
  );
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
        <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setOpen(true)}>{value ? "Replace" : "Upload or choose image"}</button>
        {value && <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => onChange("")}>Remove</button>}
      </div>
      {f.help && <small>{f.help}</small>}
      {open && <Picker onPick={(url) => { onChange(url); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function GalleryField({ f, value, onChange, disabled }: { f: Field; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= value.length) return; const n = [...value]; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div className="field">
      <span>{f.label}</span>
      {value.length === 0 ? <p className="muted ee-noimg">No images yet.</p> : (
        <ul className="ee-gal">
          {value.map((src, i) => (
            <li key={src + i}>
              {src.startsWith("http") || src.startsWith("/") ? <img src={src} alt="" /> : <span className="muted">Wix image</span>}
              <div className="ee-gal-tools">
                <button type="button" onClick={() => move(i, -1)} disabled={disabled || i === 0} aria-label={`Move image ${i + 1} earlier`}>←</button>
                <button type="button" onClick={() => move(i, 1)} disabled={disabled || i === value.length - 1} aria-label={`Move image ${i + 1} later`}>→</button>
                <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} disabled={disabled} aria-label={`Remove image ${i + 1}`}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row-gap"><button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setOpen(true)}>+ Add image</button></div>
      {f.help && <small>{f.help}</small>}
      {open && <Picker onPick={(url) => { onChange([...value, url]); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function MediaField({ f, value, onChange, disabled }: { f: Field; value: any; onChange: (v: any) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const src = typeof value === "string" ? value : "";
  return (
    <div className="field">
      <span>{f.label}</span>
      {src ? (src.startsWith("http") ? <audio controls preload="none" src={src} className="ee-audio" /> : <span className="muted">Audio file set (Wix media)</span>) : <p className="muted ee-noimg">No file.</p>}
      <div className="row-gap">
        <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setOpen(true)}>{src ? "Replace" : "Upload or choose audio"}</button>
        {src && <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => onChange("")}>Remove</button>}
      </div>
      {f.help && <small>{f.help}</small>}
      {open && <Picker kind="audio" onPick={(url) => { onChange(url); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

// ── The article editor ─────────────────────────────────────────────────────────────────────────
// Structured blocks (paragraph, heading, subheading, quote, list, image with caption, divider) with
// a formatting toolbar. Text is stored as plain text with a tiny inline syntax (**bold**, *italic*,
// [link](https://…)) and rendered by src/lib/blocks.ts, which escapes everything first — so what an
// editor types can never inject markup or scripts. Preview shows exactly what readers will see.
const BLOCK_TYPES = [
  { t: "p", label: "Paragraph" },
  { t: "h2", label: "Heading" },
  { t: "h3", label: "Subheading" },
  { t: "quote", label: "Quote" },
  { t: "ul", label: "Bulleted list" },
  { t: "ol", label: "Numbered list" },
  { t: "image", label: "Image" },
  { t: "hr", label: "Divider" },
];
const TEXT_TYPES = ["p", "h2", "h3"];

function RichEditor({ blocks, onChange, disabled }: { blocks: Block[]; onChange: (b: Block[]) => void; disabled?: boolean }) {
  const [picker, setPicker] = useState<number | null>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");
  // the gap between blocks where the "insert" menu is open (index the new block takes)
  const [insertAt, setInsertAt] = useState<number | null>(null);
  // the text box the toolbar acts on: the last one focused
  const focused = useRef<{ i: number; el: HTMLTextAreaElement; list: boolean } | null>(null);
  const upd = (i: number, patch: Partial<Block>) => onChange(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const add = (t: string, at = blocks.length) => {
    const b: Block = t === "hr" ? { t } : t === "image" ? { t, src: "", alt: "", caption: "", credit: "" } : t === "ul" || t === "ol" ? { t, items: [""] } : { t, text: "" };
    const n = [...blocks]; n.splice(at, 0, b); onChange(n);
    setInsertAt(null);
    if (t === "image") setPicker(at);
  };
  /** Move block i so it sits right before block j (j = blocks.length: to the end). */
  const placeBefore = (i: number, j: number) => {
    if (j === i || j === i + 1) return;
    const n = [...blocks]; const [b] = n.splice(i, 1); n.splice(j > i ? j - 1 : j, 0, b); onChange(n);
  };
  const excerpt = (b: Block) => { const s = (b.text ?? b.items?.join(" ") ?? "").replace(/[*\[\]]/g, "").trim(); return s.length > 48 ? s.slice(0, 46) + "…" : s || "(empty)"; };
  const KIND: Record<string, string> = { p: "Paragraph", h2: "Heading", h3: "Subheading", quote: "Quote", ul: "List", ol: "List" };
  const inserter = (at: number) => (
    <div className={`be-ins${insertAt === at ? " open" : ""}`}>
      {insertAt === at ? (
        <div className="be-ins-menu" role="group" aria-label="Insert a block here">
          {BLOCK_TYPES.map((x) => <button type="button" key={x.t} className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => add(x.t, at)}>+ {x.label}</button>)}
          <button type="button" className="be-ins-x" onClick={() => setInsertAt(null)} aria-label="Close">✕</button>
        </div>
      ) : <button type="button" className="be-ins-btn" disabled={disabled} onClick={() => setInsertAt(at)} aria-label={`Insert a block at position ${at + 1}`}><span>+</span> Insert here</button>}
    </div>
  );
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= blocks.length) return; const n = [...blocks]; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const del = (i: number) => { const b = blocks[i]; if ((b.text || b.src || b.items?.some(Boolean)) && !confirm("Remove this block?")) return; onChange(blocks.filter((_, j) => j !== i)); };
  const turnInto = (i: number, t: string) => {
    const b = blocks[i];
    const text = b.text ?? b.items?.join("\n") ?? "";
    upd(i, t === "ul" || t === "ol" ? { t, items: text.split("\n"), text: undefined } : { t, text: text.replace(/\n+/g, " "), items: undefined });
  };
  const paste = (i: number, e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\n\n") && !text.includes("\r\n\r\n")) return;
    e.preventDefault();
    const parts = text.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
    const n = [...blocks];
    n.splice(i, 1, { ...n[i], text: (n[i].text ? n[i].text + " " : "") + parts[0] }, ...parts.slice(1).map((p) => ({ t: "p", text: p })));
    onChange(n);
  };

  /** Wrap the selection of the focused text box in the inline syntax. */
  const format = (kind: "bold" | "italic" | "link") => {
    const f = focused.current;
    if (!f || disabled || !document.body.contains(f.el)) return;
    const { el, i } = f;
    const v = el.value, a = el.selectionStart, z = el.selectionEnd;
    const sel = v.slice(a, z) || (kind === "link" ? "link text" : "text");
    let ins = sel;
    if (kind === "bold") ins = `**${sel}**`;
    if (kind === "italic") ins = `*${sel}*`;
    if (kind === "link") {
      const url = prompt("Link address (https://…)", "https://");
      if (!url || !/^(https?:\/\/|mailto:|\/)/i.test(url.trim())) return;
      ins = `[${sel}](${url.trim()})`;
    }
    const next = v.slice(0, a) + ins + v.slice(z);
    if (f.list) upd(i, { items: next.split("\n") }); else upd(i, { text: next });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + ins.length, a + ins.length); });
  };
  const track = (i: number, list: boolean) => (e: React.FocusEvent<HTMLTextAreaElement>) => { focused.current = { i, el: e.currentTarget, list }; };

  return (
    <div className="be">
      <div className="be-top" role="toolbar" aria-label="Formatting">
        <button type="button" className="be-fmt" onMouseDown={(e) => e.preventDefault()} onClick={() => format("bold")} disabled={disabled || mode === "preview"} aria-label="Bold"><b>B</b></button>
        <button type="button" className="be-fmt" onMouseDown={(e) => e.preventDefault()} onClick={() => format("italic")} disabled={disabled || mode === "preview"} aria-label="Italic"><i>I</i></button>
        <button type="button" className="be-fmt" onMouseDown={(e) => e.preventDefault()} onClick={() => format("link")} disabled={disabled || mode === "preview"} aria-label="Add link">Link</button>
        <span className="ee-spacer" />
        <div className="be-mode" role="group" aria-label="Editor view">
          <button type="button" aria-pressed={mode === "write"} onClick={() => setMode("write")}>Write</button>
          <button type="button" aria-pressed={mode === "preview"} onClick={() => setMode("preview")}>Preview</button>
        </div>
      </div>
      {mode === "preview" ? (
        blocks.length ? <div className="be-preview prose-preview" dangerouslySetInnerHTML={{ __html: renderBlocks(blocks) }} /> : <p className="muted">Nothing to preview yet.</p>
      ) : <>
        {blocks.length === 0 && <p className="muted">Start writing — add a paragraph below. Pasting text with blank lines between paragraphs creates one block per paragraph.</p>}
        {blocks.map((b, i) => (<Fragment key={i}>
          {i > 0 && inserter(i)}
          <div className={`be-b be-${b.t}${b.t === "image" && alignOf(b) !== "full" ? " be-side" : ""}`}>
            <div className="be-tools">
              {[...TEXT_TYPES, "ul", "ol"].includes(b.t) ? (
                <select className="be-kind-sel" value={b.t} disabled={disabled} onChange={(e) => turnInto(i, e.target.value)} aria-label={`Block ${i + 1} type`}>
                  {BLOCK_TYPES.filter((x) => [...TEXT_TYPES, "ul", "ol"].includes(x.t)).map((x) => <option key={x.t} value={x.t}>{x.label}</option>)}
                </select>
              ) : <span className="be-kind">{BLOCK_TYPES.find((x) => x.t === b.t)?.label ?? b.t}</span>}
              <span className="ee-spacer" />
              <button type="button" onClick={() => move(i, -1)} disabled={disabled || i === 0} aria-label="Move up">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={disabled || i === blocks.length - 1} aria-label="Move down">↓</button>
              <button type="button" onClick={() => del(i)} disabled={disabled} aria-label="Remove block">✕</button>
            </div>
            {TEXT_TYPES.includes(b.t) && <textarea className="be-text" disabled={disabled} rows={b.t === "p" ? Math.min(12, Math.max(3, Math.ceil((b.text?.length ?? 0) / 90))) : 1} value={b.text ?? ""} onFocus={track(i, false)} onPaste={(e) => paste(i, e)} onChange={(e) => upd(i, { text: e.target.value })} aria-label={b.t === "p" ? `Paragraph ${i + 1}` : b.t === "h2" ? "Heading" : "Subheading"} />}
            {(b.t === "ul" || b.t === "ol") && <>
              <textarea className="be-text be-list" disabled={disabled} rows={Math.max(3, (b.items?.length ?? 1) + 1)} value={(b.items ?? []).join("\n")} onFocus={track(i, true)} onChange={(e) => upd(i, { items: e.target.value.split("\n") })} aria-label={b.t === "ul" ? "Bulleted list" : "Numbered list"} />
              <small className="muted">One item per line.</small>
            </>}
            {b.t === "quote" && <>
              <textarea className="be-text be-quote" disabled={disabled} rows={2} value={b.text ?? ""} onFocus={track(i, false)} onChange={(e) => upd(i, { text: e.target.value })} aria-label="Quote" />
              <input className="input" disabled={disabled} placeholder="Who said it (only if confirmed)" value={b.cite ?? ""} onChange={(e) => upd(i, { cite: e.target.value })} aria-label="Quote attribution" />
            </>}
            {b.t === "image" && (
              <div className="be-image">
                <div className="be-place">
                  <label><span>Layout</span>
                    <select disabled={disabled} value={alignOf(b)} onChange={(e) => upd(i, { align: e.target.value as Block["align"] })}>
                      <option value="full">Full width</option>
                      <option value="left">Left — text beside it</option>
                      <option value="right">Right — text beside it</option>
                    </select>
                  </label>
                  <label><span>{alignOf(b) === "full" ? "Place before" : "Beside"}</span>
                    <select disabled={disabled} value={i + 1 < blocks.length ? String(i + 1) : "end"} onChange={(e) => placeBefore(i, e.target.value === "end" ? blocks.length : Number(e.target.value))}>
                      {blocks.map((x, j) => (j === i || !KIND[x.t] ? null : <option key={j} value={j === i + 1 ? String(i + 1) : String(j)}>{KIND[x.t]}: {excerpt(x)}</option>))}
                      <option value="end">At the end of the story</option>
                    </select>
                  </label>
                </div>
                {alignOf(b) !== "full" && <small className="muted">The image sits beside the block chosen and the ones after it (heading and paragraphs), like a magazine page. On phones it goes above them, full width.</small>}
                {b.src ? <img src={b.src} alt="" /> : <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPicker(i)}>Upload or choose image</button>}
                {b.src && <button type="button" className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => setPicker(i)}>Replace</button>}
                <input className="input" disabled={disabled} placeholder="Alt text — describe the image" value={b.alt ?? ""} onChange={(e) => upd(i, { alt: e.target.value })} aria-label="Alt text" />
                <input className="input" disabled={disabled} placeholder="Caption" value={b.caption ?? ""} onChange={(e) => upd(i, { caption: e.target.value })} aria-label="Caption" />
                <input className="input" disabled={disabled} placeholder="Credit (photographer or source)" value={b.credit ?? ""} onChange={(e) => upd(i, { credit: e.target.value })} aria-label="Credit" />
              </div>
            )}
            {b.t === "hr" && <hr />}
            {b.t === "gallery" && <small className="muted">Gallery{b.title ? ` “${b.title}”` : ""}: {b.photos?.length ?? 0} photos, each with its own caption and alt text. Use Preview to see it.</small>}
          </div>
        </Fragment>))}
        <div className="be-add" role="group" aria-label="Add a block at the end">
          <span className="be-add-l">Add at the end:</span>
          {BLOCK_TYPES.map((x) => <button type="button" key={x.t} className="btn btn-quiet btn-sm" disabled={disabled} onClick={() => add(x.t)}>+ {x.label}</button>)}
        </div>
        <p className="muted be-help">Select words and use B, I or Link — or type **bold**, *italic*, [link text](https://example.com).</p>
      </>}
      {picker !== null && <Picker onPick={(url) => { upd(picker, { src: url }); setPicker(null); }} onClose={() => setPicker(null)} />}
    </div>
  );
}

const CSS = `
.ee-bar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 0; margin-bottom: 12px; background: #F5F7FC; border-bottom: 1px solid var(--color-border); }
.ee-spacer { flex: 1; }
.ee-hint { font-size: 13px; }
.ee-small { font-size: 13px; margin: 0; }
.ee-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.ee-main { display: grid; gap: 20px; padding: 24px; background: #fff; border: 1px solid var(--color-border); border-radius: 8px; min-width: 0; }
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
.ee-audio { width: 100%; }
.ee-gal { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
.ee-gal li { display: grid; gap: 4px; }
.ee-gal img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; background: #EEF4FF; }
.ee-gal-tools { display: flex; gap: 4px; }
.ee-gal-tools button, .be-tools button { min-width: 32px; height: 32px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; cursor: pointer; }
.ee-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(11, 31, 77, .55); }
.ee-modal-box { width: min(100%, 980px); max-height: 86vh; overflow: auto; padding: 20px; background: #F5F7FC; border-radius: 10px; }
.be { display: grid; gap: 10px; }
.be-top { position: sticky; top: 58px; z-index: 3; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 6px; background: #fff; border: 1px solid var(--color-border); border-radius: 6px; }
.be-fmt { min-width: 40px; height: 36px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; font: 600 14px var(--font-sans); cursor: pointer; }
.be-fmt:disabled { opacity: .45; cursor: default; }
.be-mode { display: inline-flex; border: 1px solid var(--color-border); border-radius: 4px; overflow: hidden; }
.be-mode button { height: 36px; padding: 0 12px; border: 0; background: #fff; font: 500 13px var(--font-sans); cursor: pointer; }
.be-mode button[aria-pressed="true"] { background: var(--color-royal); color: #fff; }
.be-b { position: relative; padding: 10px 12px 12px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; }
.be-b:focus-within { border-color: var(--color-royal); }
.be-tools { display: flex; gap: 4px; align-items: center; margin-bottom: 6px; }
.be-kind, .be-kind-sel { font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--color-muted-foreground); }
.be-kind-sel { height: 32px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; padding: 0 6px; }
.be-text { width: 100%; border: 0; resize: vertical; font: 18px/1.65 var(--font-serif); color: var(--color-ink); background: transparent; }
.be-text:focus { outline: none; }
.be-h2 .be-text { font: 26px/1.2 var(--font-display); }
.be-h3 .be-text { font: 21px/1.3 var(--font-display); }
.be-list { font-size: 17px; }
.be-quote { font: italic 22px/1.4 var(--font-display) !important; }
.be-image { display: grid; gap: 8px; }
.be-image img { max-width: 100%; max-height: 280px; border-radius: 4px; }
.be-add { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.be-add-l { font-size: 12px; color: var(--color-muted-foreground); margin-right: 4px; }
.be-ins { display: flex; justify-content: center; margin: -4px 0; }
.be-ins-btn { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 12px; border: 1px dashed transparent; border-radius: 999px; background: none; color: var(--color-muted-foreground); font: 500 12px var(--font-sans); cursor: pointer; opacity: .55; }
.be-ins-btn span { font-size: 16px; line-height: 1; }
.be-ins-btn:hover, .be-ins-btn:focus-visible { opacity: 1; border-color: var(--color-royal); color: var(--color-royal); background: #fff; }
.be-ins.open { margin: 2px 0; }
.be-ins-menu { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center; padding: 8px; border: 1px dashed var(--color-royal); border-radius: 6px; background: #F5F7FC; }
.be-ins-x { width: 30px; height: 30px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; cursor: pointer; }
.be-place { display: flex; flex-wrap: wrap; gap: 10px; }
.be-place label { display: grid; gap: 4px; flex: 1 1 220px; font-size: 12px; color: var(--color-muted-foreground); }
.be-place select { height: 38px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; padding: 0 8px; font: 14px var(--font-sans); color: var(--color-ink); max-width: 100%; }
.be-side { border-left: 3px solid var(--color-royal); }
.be-preview { display: flow-root; }
.be-preview figure { margin: 1em 0; }
.be-preview figure.fig-left { float: left; width: 46%; margin: .3em 1.4em 1em 0; }
.be-preview figure.fig-right { float: right; width: 46%; margin: .3em 0 1em 1.4em; }
.be-preview hr { clear: both; }
.be-help { font-size: 12px; margin: 0; }
.be-preview { padding: 20px; background: #fff; border: 1px solid var(--color-border); border-radius: 6px; font: 18px/1.7 var(--font-serif); color: var(--color-ink); overflow-wrap: anywhere; }
.be-preview h2 { font: 30px/1.2 var(--font-display); margin: 1.2em 0 .4em; }
.be-preview h3 { font: 23px/1.3 var(--font-display); margin: 1em 0 .4em; }
.be-preview blockquote { margin: 1em 0; padding-left: 18px; border-left: 3px solid var(--color-gold, #C8A24A); font-style: italic; }
.be-preview img { max-width: 100%; height: auto; }
.be-preview figcaption { font: 13px/1.4 var(--font-sans); color: var(--color-muted-foreground); margin-top: 6px; }
.be-preview .credit { margin-left: 6px; opacity: .8; }
@media (max-width: 1100px) { .ee-grid { grid-template-columns: 1fr; } .ee-side { position: static; } }
@media (max-width: 640px) { .ee-main { padding: 16px; } .ee-bar .btn { flex: 1 1 auto; } .be-top { top: 0; } }
`;
