// Browser helper for /api/admin calls: sends the admin header the server requires and turns error
// responses into readable messages.
export async function adminFetch<T = any>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-mda-admin", "1");
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, body, credentials: "same-origin" });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error("Your session has ended. Sign in again (your text is still on this page — copy it first).");
  if (!res.ok) throw new Error(data.error || `The request failed (${res.status}).`);
  return data as T;
}
