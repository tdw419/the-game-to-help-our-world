/**
 * Smallest Hilbert order p >= 1 whose grid (2^p x 2^p = 4^p cells) fits `count` items.
 */
export function minHilbertOrder(count) {
    const needed = Math.max(1, Math.ceil(count));
    let order = 1;
    while ((1 << (order * 2)) < needed) {
        order++;
    }
    return order;
}
function rot(n, x, y, rx, ry) {
    if (ry === 0) {
        if (rx === 1) {
            x = n - 1 - x;
            y = n - 1 - y;
        }
        return [y, x];
    }
    return [x, y];
}
/**
 * Convert 1D Hilbert distance `d` into 2D coordinates (x, y) for grid side N = 2^order.
 */
export function d2xy(order, d) {
    if (!Number.isInteger(order) || order < 1 || order > 15) {
        throw new RangeError(`Hilbert order must be an integer in [1, 15], got ${order}`);
    }
    const n = 1 << order;
    const maxD = n * n - 1;
    if (!Number.isInteger(d) || d < 0 || d > maxD) {
        throw new RangeError(`Hilbert distance must be an integer in [0, ${maxD}], got ${d}`);
    }
    let t = d;
    let x = 0;
    let y = 0;
    for (let s = 1; s < n; s <<= 1) {
        const rx = 1 & (t >> 1);
        const ry = 1 & (t ^ rx);
        [x, y] = rot(s, x, y, rx, ry);
        x += s * rx;
        y += s * ry;
        t >>= 2;
    }
    return { x, y };
}
/**
 * Convert 2D coordinates (x, y) into 1D Hilbert distance `d` for grid side N = 2^order.
 */
export function xy2d(order, x, y) {
    if (!Number.isInteger(order) || order < 1 || order > 15) {
        throw new RangeError(`Hilbert order must be an integer in [1, 15], got ${order}`);
    }
    const n = 1 << order;
    if (!Number.isInteger(x) || x < 0 || x >= n || !Number.isInteger(y) || y < 0 || y >= n) {
        throw new RangeError(`Coordinates (${x}, ${y}) out of bounds for grid ${n}x${n}`);
    }
    let cx = x;
    let cy = y;
    let d = 0;
    for (let s = n >> 1; s > 0; s >>= 1) {
        const rx = (cx & s) > 0 ? 1 : 0;
        const ry = (cy & s) > 0 ? 1 : 0;
        d += s * s * ((3 * rx) ^ ry);
        [cx, cy] = rot(s, cx, cy, rx, ry);
    }
    return d;
}
/**
 * Geometry OS semantic stratum base colors (RGBA uint8).
 * - cyan: Focus / Dev / Innovation
 * - purple: Creative / Community / Mental Health
 * - green: System / Ecology / Core Actions
 * - amber: Emergency / Highlight / Meta
 * - gray: Default / General
 */
export const STRATUM_BASE_RGBA = {
    cyan: [34, 211, 238, 255],
    purple: [192, 132, 252, 255],
    green: [52, 211, 153, 255],
    amber: [251, 191, 36, 255],
    gray: [148, 163, 184, 255],
};
/**
 * Modulate a stratum base color by a normalized intensity weight in [0, 1].
 * Preserves hue recognizability (minimum 45% brightness) while encoding scalar weight.
 */
export function stratumToRgba(stratum, weight01 = 1) {
    const base = STRATUM_BASE_RGBA[stratum] ?? STRATUM_BASE_RGBA.gray;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(weight01) ? weight01 : 1));
    const scale = 0.45 + 0.55 * clamped;
    return [
        Math.round(base[0] * scale),
        Math.round(base[1] * scale),
        Math.round(base[2] * scale),
        255,
    ];
}
