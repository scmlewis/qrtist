export function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
}

export function isDecorativeDot(seed, row, col) {
    let h = (seed ^ Math.imul(row + 1024, 374761393) ^ Math.imul(col + 1024, 668265263)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return (h & 0xff) < 122;
}

export function getCircleLayout(size, numModules) {
    const totalGridModules = Math.ceil(numModules * Math.SQRT2) + 4;
    const mSize = size / totalGridModules;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2;
    const innerSize = numModules * mSize;
    const qrOriginX = cx - innerSize / 2;
    const qrOriginY = cy - innerSize / 2;
    const padModules = Math.ceil((totalGridModules - numModules) / 2);
    const quietZone = 2;
    const maxDotRadius = radius - mSize * 0.9;
    return {
        totalGridModules,
        mSize,
        cx,
        cy,
        radius,
        innerSize,
        qrOriginX,
        qrOriginY,
        padModules,
        quietZone,
        maxDotRadius
    };
}
