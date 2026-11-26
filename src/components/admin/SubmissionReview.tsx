// Review controls for one form submission: status + internal notes, saved to SubmissionReviews.
import { useState } from "react";
import { adminFetch } from "./api";
import { REVIEW_STATES } from "../../lib/forms";

export default function SubmissionReview({ submissionId, formId, status, notes }: { submissionId: string; formId: string; status: string; notes: string }) {
  const [s, setS] = useState(status || "new");
  const [n, setN] = useState(notes || "");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setMsg("");
    try { await adminFetch("/api/admin/submissions", { method: "POST", json: { submissionId, formId, status: s, notes: n } }); setMsg("Saved."); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div className="sr">
      <label className="field"><span>Review status</span>
        <select value={s} onChange={(e) => setS(e.target.value)}>{REVIEW_STATES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
      </label>
      <label className="field"><span>Internal notes</span><textarea rows={2} value={n} onChange={(e) => setN(e.target.value)} placeholder="Who contacted her, what was agreed…" /></label>
      <div className="row-gap">
        <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save review"}</button>
        {s === "approved" && <a className="btn btn-line btn-sm" href="/admin/stories/new">Start a story draft</a>}
        {msg && <span className="muted" role="status">{msg}</span>}
      </div>
      <style>{`.sr { display: grid; gap: 8px; } .sr textarea { min-height: 64px !important; }`}</style>
    </div>
  );
}
