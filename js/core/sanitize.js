export function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const SAFE_IMAGE_DATA_URI_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml)(?:;[a-z0-9=+-]+)*,/i;

export function sanitizeLogoDataUrl(url) {
    if (typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed || !SAFE_IMAGE_DATA_URI_RE.test(trimmed)) return null;
    return trimmed;
}
