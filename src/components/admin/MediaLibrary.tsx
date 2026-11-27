// The site's Wix Media Manager, browsable and uploadable. Used as a page and as the picker inside
// image fields (onPick).
import { useEffect, useRef, useState } from "react";
import { adminFetch } from "./api";

export interface MediaFile { id: string; name: string; url: string; thumb?: string; width?: number | null; height?: number | null; ready?: boolean }

export default function MediaLibrary({ onPick, onClose, kind = "image" }: { onPick?: (f: MediaFile) => void; onClose?: () => void; kind?: "image" | "audio" }) {
  const audio = kind === "audio";
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const load = async () => {
    setError("");
    try { setFiles((await adminFetch<{ files: MediaFile[] }>(audio ? "/api/admin/media?type=audio" : "/api/admin/media")).files); }
    catch (e) { setError((e as Error).message); setFiles([]); }
  };
  useEffect(() => { load(); }, []);

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true); setError("");
    try {
      for (const file of Array.from(list)) {
        const fd = new FormData();
        fd.append("file", file);
        const { file: f } = await adminFetch<{ file: MediaFile }>("/api/admin/media", { method: "POST", body: fd });
        setFiles((cur) => [f, ...(cur ?? [])]);
        if (onPick && list.length === 1) onPick(f);
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };

  const shown = (files ?? []).filter((f) => !q || f.name?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="ml">
      <div className="ml-bar">
        <input className="input ml-q" type="search" placeholder="Search by file name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
        <label className="btn btn-royal ml-up">
          {busy ? "Uploading…" : "Upload"}
          <input ref={input} type="file" accept={audio ? "audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/aac" : "image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf"} multiple hidden disabled={busy} onChange={(e) => upload(e.target.files)} />
        </label>
        {onClose && <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>}
      </div>
      <p className="muted ml-hint">{audio ? "Audio files (MP3, M4A, WAV) up to 20 MB." : "Images up to 10 MB. Add alt text and credits where the image is used — never guess a photographer's name."}</p>
      {error && <p className="notice notice-err" role="alert">{error}</p>}
      {files === null ? <p className="muted" aria-busy="true">Loading the media library…</p> : shown.length === 0 ? <p className="muted">{q ? "No file matches." : audio ? "No audio files yet. Upload the first one." : "No images yet. Upload the first one."}</p> : (
        <ul className="ml-grid">
          {shown.map((f) => (
            <li key={f.id}>
              <button type="button" className="ml-item" onClick={() => onPick?.(f)} disabled={!onPick} title={f.name}>
                {audio ? <span className="ml-audio" aria-hidden="true">♪</span> : <img src={f.thumb || f.url} alt="" loading="lazy" />}
                <span className="ml-name">{f.name}</span>
                {f.width && <span className="ml-size">{f.width}×{f.height}</span>}
              </button>
              {!onPick && <button type="button" className="ml-copy" onClick={() => navigator.clipboard?.writeText(f.url)}>Copy link</button>}
            </li>
          ))}
        </ul>
      )}
      <style>{`
        .ml-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
        .ml-q { max-width: 320px; min-height: 40px; }
        .ml-up { cursor: pointer; }
        .ml-hint { font-size: 13px; margin: 10px 0; }
        .ml-grid { list-style: none; margin: 12px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
        .ml-item { display: grid; gap: 4px; width: 100%; padding: 6px; background: #fff; border: 1px solid var(--color-border); border-radius: 6px; text-align: left; cursor: pointer; font: inherit; }
        .ml-item:disabled { cursor: default; }
        .ml-item:hover:not(:disabled), .ml-item:focus-visible { border-color: var(--color-royal); }
        .ml-item img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; background: #EEF4FF; }
        .ml-audio { display: grid; place-items: center; aspect-ratio: 1; border-radius: 4px; background: #EEF4FF; font-size: 34px; color: var(--color-royal); }
        .ml-name { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ml-size { font-size: 11px; color: var(--color-muted-foreground); }
        .ml-copy { margin-top: 4px; background: none; border: 0; color: var(--color-royal); font-size: 12px; cursor: pointer; padding: 0; }
      `}</style>
    </div>
  );
}
