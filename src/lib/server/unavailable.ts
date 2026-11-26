// A detail page whose content can't be loaded (Wix unreachable): say so, with a 503, instead of a
// misleading 404 or a crash.
export const unavailable = () =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Temporarily unavailable · A Mulher de Aço</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:0 20px;color:#0B1F4D"><h1 style="font-weight:500">This page is temporarily unavailable.</h1><p>We couldn't load it just now. Please try again in a moment.</p><p><a href="/" style="color:#1748C9">Back to the home page</a></p></body></html>`,
    { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "60" } },
  );
