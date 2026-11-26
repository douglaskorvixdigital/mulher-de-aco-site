// Editor for site content kept in SiteContent: the Home page, settings, institutional and legal
// pages. Fields are fixed per page, so editors change words, links, images and order — never the
// layout. Save keeps a draft (previewable); Publish makes it live (administrators).
import { useEffect, useState } from "react";
import { adminFetch } from "./api";
import MediaLibrary from "./MediaLibrary";

export type CField =
  | { key: string; label: string; kind: "text" | "textarea" | "long" | "image"; help?: string }
  | { key: string; label: string; kind: "lines"; help?: string }
  | { key: string; label: string; kind: "sections"; labels: Record<string, string> }
  | { key: string; label: string; kind: "social" }
  | { key: string; label: string; kind: "select"; options: { value: string; label: string }[]; help?: string };

interface Props {
  contentKey: string;
  title: string;
  fields: CField[];
  draft: Record<string, any>;
  hasUnpublished: boolean;
  previewHref?: string;
  canPublish: boolean;
}

export default function ContentEditor({ contentKey, fields, draft, hasUnpublished, previewHref, canPublish }: Props) {
  const [v, setV] = useState<Record<string, any>>(draft);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(hasUnpublished);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [picker, setPicker] = useState<string | null>(null);
  const set = (k: string, val: any) => { setV((c) => ({ ...c, [k]: val })); setDirty(true); setMsg(null); };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    setBusy("save");
    try { await adminFetch(`/api/admin/content/${contentKey}`, { method: "PUT", json: { draft: v } }); setDirty(false); setPending(true); setMsg({ ok: true, text: canPublish ? "Draft saved. Preview it, then publish when ready." : "Draft saved. An administrator can publish it." }); return true; }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); return false; }
    finally { setBusy(""); }
  };
  const publish = async () => {
    if (dirty && !(await save())) return;
    if (!confirm("Publish these changes? They will be live for every visitor.")) return;
    setBusy("publish");
    try { await adminFetch(`/api/admin/content/${contentKey}`, { method: "POST", json: {} }); setPending(false); setMsg({ ok: true, text: "Published. The live site now shows these changes." }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  return (
    <form className="ce" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="ce-bar">
        {pending ? <span className="badge b-pending">Unpublished changes</span> : <span className="badge b-published">Live version</span>}
        {dirty && <span className="muted">Not saved yet</span>}
        <span style={{ flex: 1 }} />
        {previewHref && <a className="btn btn-quiet" href={previewHref} target="_blank" rel="noopener">Preview draft ↗</a>}
        <button className="btn btn-quiet" type="submit" disabled={!!busy}>{busy === "save" ? "Saving…" : "Save draft"}</button>
        {canPublish && <button className="btn btn-royal" type="button" disabled={!!busy || (!pending && !dirty)} onClick={publish}>{busy === "publish" ? "Publishing…" : "Publish"}</button>}
      </div>
      {msg && <p className={`notice ${msg.ok ? "notice-ok" : "notice-err"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
      <div className="ce-body card">
        {fields.map((f) => {
          const id = `c-${f.key}`;
          if (f.kind === "sections") {
            const list: { id: string; visible: boolean }[] = v[f.key] ?? [];
            const mv = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; set(f.key, n); };
            return (
              <fieldset className="field ce-sections" key={f.key}>
                <legend>{f.label}</legend>
                <small>Order and visibility of the Home sections. Sections with no published content stay hidden automatically.</small>
                <ol>
                  {list.map((s, i) => (
                    <li key={s.id}>
                      <label className="check"><input type="checkbox" checked={s.visible} onChange={(e) => set(f.key, list.map((x, j) => (j === i ? { ...x, visible: e.target.checked } : x)))} /><span>{f.labels[s.id] ?? s.id}</span></label>
                      <span className="row-gap"><button type="button" onClick={() => mv(i, -1)} disabled={i === 0} aria-label={`Move ${f.labels[s.id]} up`}>↑</button><button type="button" onClick={() => mv(i, 1)} disabled={i === list.length - 1} aria-label={`Move ${f.labels[s.id]} down`}>↓</button></span>
                    </li>
                  ))}
                </ol>
              </fieldset>
            );
          }
          if (f.kind === "social") {
            const list: { label: string; url: string }[] = v[f.key] ?? [];
            return (
              <fieldset className="field" key={f.key}>
                <legend>{f.label}</legend>
                {list.map((s, i) => (
                  <div className="row-gap ce-social" key={i}>
                    <input className="input" placeholder="Instagram" value={s.label} onChange={(e) => set(f.key, list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Network name" />
                    <input className="input" placeholder="https://…" value={s.url} onChange={(e) => set(f.key, list.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} aria-label="Profile link" />
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(f.key, list.filter((_, j) => j !== i))}>Remove</button>
                  </div>
                ))}
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(f.key, [...list, { label: "", url: "" }])}>+ Add a social profile</button>
              </fieldset>
            );
          }
          if (f.kind === "image") return (
            <div className="field" key={f.key}>
              <span>{f.label}</span>
              {v[f.key] ? <img src={v[f.key]} alt="" className="ce-img" /> : <p className="muted">No image — the design falls back to the cover portrait.</p>}
              <div className="row-gap"><button type="button" className="btn btn-quiet btn-sm" onClick={() => setPicker(f.key)}>{v[f.key] ? "Replace" : "Choose image"}</button>{v[f.key] && <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(f.key, "")}>Remove</button>}</div>
              {f.help && <small>{f.help}</small>}
            </div>
          );
          if (f.kind === "select") return (
            <label className="field" htmlFor={id} key={f.key}><span>{f.label}</span><select id={id} value={v[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{f.help && <small>{f.help}</small>}</label>
          );
          const val = f.kind === "lines" ? (Array.isArray(v[f.key]) ? v[f.key].join("\n") : v[f.key] ?? "") : v[f.key] ?? "";
          return (
            <label className="field" htmlFor={id} key={f.key}>
              <span>{f.label}</span>
              {f.kind === "text" ? <input id={id} value={val} onChange={(e) => set(f.key, e.target.value)} /> : <textarea id={id} rows={f.kind === "long" ? 14 : 4} value={val} onChange={(e) => set(f.key, f.kind === "lines" ? e.target.value.split("\n") : e.target.value)} />}
              {"help" in f && f.help && <small>{f.help}</small>}
            </label>
          );
        })}
      </div>
      {picker && <div className="ee-modal" role="dialog" aria-modal="true" aria-label="Choose an image"><div className="ee-modal-box"><MediaLibrary onPick={(file) => { set(picker, file.url); setPicker(null); }} onClose={() => setPicker(null)} /></div></div>}
      <style>{`
        .ce-bar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding: 10px 0; margin-bottom: 12px; background: #F5F7FC; border-bottom: 1px solid var(--color-border); }
        .ce-body { display: grid; gap: 20px; max-width: 900px; }
        .ce-sections ol { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; }
        .ce-sections li { display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border: 1px solid var(--color-border); border-radius: 6px; background: #fff; }
        .ce-sections button { width: 30px; height: 30px; border: 1px solid var(--color-border); border-radius: 4px; background: #fff; cursor: pointer; }
        .ce-social .input { flex: 1; min-width: 160px; min-height: 40px; }
        .ce-img { max-width: 260px; border-radius: 4px; }
        .ee-modal { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgba(11, 31, 77, .55); }
        .ee-modal-box { width: min(100%, 980px); max-height: 86vh; overflow: auto; padding: 20px; background: #F5F7FC; border-radius: 10px; }
      `}</style>
    </form>
  );
}
