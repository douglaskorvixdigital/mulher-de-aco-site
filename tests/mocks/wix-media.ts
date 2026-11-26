// Test double for @wix/media: nothing is uploaded; calls are recorded.
export const calls: any[] = [];
export const files = {
  async listFiles(o: any) { calls.push(["list", o]); return { files: [] }; },
  async generateFileUploadUrl(mime: string, o: any) { calls.push(["upload", mime, o]); return { uploadUrl: "https://upload.invalid/x" }; },
};
