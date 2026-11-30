// Draws the staff editing buttons. Loaded on demand, only when the staff hint cookie is present.
type Tools = { name: string; actions: { label: string; href: string }[]; edit: Record<string, string> };
const withReturn = (href: string) => `${href}${href.includes("?") ? "&" : "?"}return=${encodeURIComponent(location.pathname + location.hash)}`;
const link = (cls: string, href: string, text: string) => Object.assign(document.createElement("a"), { className: cls, href, textContent: text });

export async function drawTools() {
  let t: Tools;
  try {
    const res = await fetch(`/api/admin/tools?path=${encodeURIComponent(location.pathname)}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) document.cookie = "mda_staff=; Max-Age=0; path=/"; // session ended
    if (!res.ok) return;
    t = await res.json();
  } catch {
    return;
  }
  for (const bar of document.querySelectorAll<HTMLElement>("[data-tools]")) {
    if (bar.childElementCount || !t.actions.length) continue;
    bar.append(Object.assign(document.createElement("p"), { className: "adm-tools-who", textContent: `Editing as ${t.name}` }));
    for (const a of t.actions) bar.append(link("btn btn-royal btn-sm adm-tools-btn", withReturn(a.href), a.label));
    bar.append(link("btn btn-line btn-sm", "/admin/dashboard", "Admin"));
    bar.hidden = false;
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-item]")) {
    const href = t.edit[el.dataset.item!];
    if (!href || el.querySelector(":scope > .adm-edit")) continue;
    el.classList.add("adm-editable");
    const a = link("adm-edit", withReturn(href), "Edit");
    a.setAttribute("aria-label", `Edit ${el.querySelector("h2, h3, .headline")?.textContent?.trim() || "this item"}`);
    el.append(a);
  }
}
