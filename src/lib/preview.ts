const PREVIEWABLE = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

/** Types a browser can show inline. Everything else is served as a download. */
export function isPreviewable(mimeType: string) {
  return PREVIEWABLE.has(mimeType);
}
