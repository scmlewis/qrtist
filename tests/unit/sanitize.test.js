import { describe, it, expect } from 'vitest';
import { escapeHtml, sanitizeLogoDataUrl } from '../../js/core/sanitize.js';

describe('core/sanitize', () => {
    it('escapes HTML special characters', () => {
        expect(escapeHtml(`<img src="x" onerror="alert('1')">&`)).toBe(
            '&lt;img src=&quot;x&quot; onerror=&quot;alert(\'1\')&quot;&gt;&amp;'
        );
    });

    it('accepts valid image data URIs', () => {
        const png = 'data:image/png;base64,iVBORw0KGgo=';
        const svg = 'data:image/svg+xml;utf8,<svg></svg>';
        expect(sanitizeLogoDataUrl(png)).toBe(png);
        expect(sanitizeLogoDataUrl(svg)).toBe(svg);
    });

    it('rejects non-image, external, and javascript URIs', () => {
        expect(sanitizeLogoDataUrl('https://evil.example/logo.png')).toBeNull();
        expect(sanitizeLogoDataUrl('javascript:alert(1)')).toBeNull();
        expect(sanitizeLogoDataUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
        expect(sanitizeLogoDataUrl('')).toBeNull();
        expect(sanitizeLogoDataUrl(null)).toBeNull();
    });
});
