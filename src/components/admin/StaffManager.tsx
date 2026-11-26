import { useState } from "react";
import { adminFetch } from "./api";

interface Member { id: string; email: string; name: string; role: string; active: boolean; self: boolean }

export default function StaffManager({ staff }: { staff: Member[] }) {
  const [list, setList] = useState(staff);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("editor");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const call = async (body: any, after: () => void) => {
    setMsg(null);
    try { await adminFetch("/api/admin/staff", { method: "POST", json: body }); after(); setMsg({ ok: true, t: "Saved." }); }
    catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
  };
  return (
    <div className="sm">
      {msg && <p className={`notice ${msg.ok ? "notice-ok" : "notice-err"}`} role={msg.ok ? "status" : "alert"}>{msg.t}</p>}
      <table className="tbl">
        <thead><tr><th>Person</th><th>Role</th><th>Access</th></tr></thead>
        <tbody>
          {list.map((m) => (
            <tr key={m.id}>
              <td><strong>{m.name || "—"}</strong>{m.self && <span className="muted"> (you)</span>}<div className="muted">{m.email || "Linked by member account"}</div></td>
              <td>
                <select className="input" value={m.role} disabled={m.self} aria-label={`Role for ${m.email || m.name}`} onChange={(e) => { const r = e.target.value; call({ action: "role", id: m.id, role: r }, () => setList((l) => l.map((x) => (x.id === m.id ? { ...x, role: r } : x)))); }}>
                  <option value="admin">Administrator</option><option value="editor">Editor</option>
                </select>
              </td>
              <td>
                <label className="check"><input type="checkbox" checked={m.active} disabled={m.self} onChange={(e) => { const a = e.target.checked; if (!a && !confirm(`Remove access for ${m.email || m.name}?`)) return; call({ action: "active", id: m.id, active: a }, () => setList((l) => l.map((x) => (x.id === m.id ? { ...x, active: a } : x)))); }} /><span>{m.active ? "Active" : "No access"}</span></label>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="card sm-add" onSubmit={(e) => { e.preventDefault(); call({ action: "add", email, name, role }, () => { setList((l) => [...l, { id: crypto.randomUUID(), email: email.toLowerCase(), name, role, active: true, self: false }]); setEmail(""); setName(""); }); }}>
        <h2>Give someone access</h2>
        <p className="muted">They sign up on this site with this exact email (Admin login → Sign in → Sign up), then they can open the admin.</p>
        <div className="sm-row">
          <label className="field"><span>Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>Role</span><select value={role} onChange={(e) => setRole(e.target.value)}><option value="editor">Editor</option><option value="admin">Administrator</option></select></label>
          <button className="btn btn-royal" type="submit">Add</button>
        </div>
      </form>
      <div className="card"><h2>What each role can do</h2>
        <p><strong>Administrator</strong> — everything: publish, schedule, unpublish, archive and delete; Home and pages; settings; staff and roles; newsletter export.</p>
        <p><strong>Editor</strong> — create and edit drafts, upload media, prepare stories, events, editions and profiles, review submissions, and submit work for approval. Editors can't publish, change live content, manage people or settings.</p>
      </div>
      <style>{`.sm { display: grid; gap: 16px; } .sm h2 { margin: 0 0 6px; font-family: var(--font-sans); font-size: 15px; font-weight: 700; } .sm-row { display: grid; grid-template-columns: 2fr 1.4fr 1fr auto; gap: 10px; align-items: end; } .sm .card p { margin: 6px 0; } @media (max-width: 800px) { .sm-row { grid-template-columns: 1fr; } }`}</style>
    </div>
  );
}
