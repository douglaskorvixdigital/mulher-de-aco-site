// Media library: list the site's Wix Media Manager files, and upload new ones.
// Upload: the admin UI posts the file here; the server asks Wix for a signed upload URL (elevated)
// and PUTs the bytes to it, then returns the stored file (its static.wixstatic.com URL is what
// image fields keep). No duplicate store: files live in the site's own Media Manager.
// docs: https://dev.wix.com/docs/api-reference/assets/media/media-manager/files/upload-api
import type { APIRoute } from "astro";
import { auth } from "@wix/essentials";
import { files } from "@wix/media";
import { handle, audit } from "../../../lib/server/admin";
import { HttpError } from "../../../lib/server/cms";

const MAX = 10 * 1024 * 1024;
const MAX_AUDIO = 20 * 1024 * 1024; // podcast episodes; longer files go on a podcast host (external audio link)
const TYPES = /^(image\/(jpeg|png|webp|gif|avif)|application\/pdf|audio\/(mpeg|mp4|x-m4a|m4a|wav|x-wav|aac))$/;
const KINDS: Record<string, string[]> = { pdf: ["DOCUMENT"], audio: ["AUDIO"] };

export const GET: APIRoute = async ({ request, url }) =>
  handle(request, url, "view", async () => {
    const list = auth.elevate(files.listFiles as any) as (o: any) => Promise<any>;
    const res = await list({ mediaTypes: KINDS[url.searchParams.get("type") ?? ""] ?? ["IMAGE"], paging: { limit: 100 } } as any);
    return {
      files: (res.files ?? []).map((f: any) => ({
        id: f._id,
        name: f.displayName,
        url: f.url,
        thumb: f.thumbnailUrl || f.url,
        width: f.media?.image?.image?.width ?? null,
        height: f.media?.image?.image?.height ?? null,
        created: f._createdDate ?? null,
        type: f.mediaType,
        ready: f.operationStatus === "READY",
      })),
    };
  });

export const POST: APIRoute = async ({ request, url }) =>
  handle(request, url, "edit", async (staff) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose a file to upload.");
    if (!TYPES.test(file.type)) throw new HttpError(415, "Upload a JPEG, PNG, WebP, GIF, AVIF, PDF, MP3, M4A or WAV file.");
    const audio = file.type.startsWith("audio/");
    if (file.size > (audio ? MAX_AUDIO : MAX)) throw new HttpError(413, audio ? "Audio files up to 20 MB, please. For longer episodes use the external audio link." : "Files up to 10 MB, please.");
    const name = file.name.replace(/[^\w.\- ]+/g, "").slice(0, 120) || "upload";
    const gen = auth.elevate(files.generateFileUploadUrl as any) as (mime: string, o: any) => Promise<{ uploadUrl: string }>;
    const { uploadUrl } = await gen(file.type, { fileName: name, sizeInBytes: String(file.size) });
    const put = await fetch(`${uploadUrl}${uploadUrl.includes("?") ? "&" : "?"}filename=${encodeURIComponent(name)}`, {
      method: "PUT",
      headers: { "content-type": file.type },
      body: await file.arrayBuffer(),
    });
    if (!put.ok) throw new HttpError(502, "Wix did not accept the upload. Please try again.");
    const out: any = await put.json().catch(() => ({}));
    const f = out.file ?? {};
    await audit(staff, "upload", "media", f.id ?? "", name);
    return { file: { id: f.id, name: f.displayName ?? name, url: f.url, width: f.media?.image?.image?.width ?? null, height: f.media?.image?.image?.height ?? null } };
  });
