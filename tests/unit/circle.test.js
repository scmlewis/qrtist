import { describe, it, expect } from 'vitest';
import { hashString, isDecorativeDot, getCircleLayout } from '../../js/design/circle.js';
import { TEMPLATES } from '../../js/design/templates.js';

describe('design/circle', () => {
    it('hashes strings deterministically', () => {
        expect(hashString('https://example.com')).toBe(hashString('https://example.com'));
        expect(hashString('https://example.com')).not.toBe(hashString('https://other.com'));
    });

    it('inscribes the QR matrix inside the circle with a safe quiet zone', () => {
        const size = 300;
        const numModules = 25;
        const layout = getCircleLayout(size, numModules);
        const halfDiagonal = (layout.innerSize * Math.SQRT2) / 2;
        expect(halfDiagonal + layout.mSize * layout.quietZone).toBeLessThanOrEqual(layout.radius + 0.01);
        expect(layout.qrOriginX).toBeGreaterThan(0);
        expect(layout.qrOriginY).toBeGreaterThan(0);
    });

    it('produces deterministic decorative dot patterns with balanced density', () => {
        const seed = hashString('https://example.com');
        let on = 0;
        let total = 0;
        for (let r = -10; r < 10; r++) {
            for (let c = -10; c < 10; c++) {
                total++;
                if (isDecorativeDot(seed, r, c)) on++;
            }
        }
        expect(on / total).toBeGreaterThan(0.3);
        expect(on / total).toBeLessThan(0.7);
    });

    it('includes circular presets in TEMPLATES', () => {
        const circularTemplates = TEMPLATES.filter(t => t.qrShape === 'circle');
        expect(circularTemplates.length).toBeGreaterThanOrEqual(2);
    });
});
