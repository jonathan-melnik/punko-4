/**
 * Geometry helpers for aim ray / obstacle intersection checks.
 * All coordinates are expected in design-space.
 */

const EPSILON = 1e-8;

export function intersectLineSegments(aStart, aEnd, bStart, bEnd, epsilon = EPSILON) {
    const ax = aEnd.x - aStart.x;
    const ay = aEnd.y - aStart.y;
    const bx = bEnd.x - bStart.x;
    const by = bEnd.y - bStart.y;

    const cross = ax * by - ay * bx;
    if (Math.abs(cross) < epsilon) {
        return null;
    }

    const dx = bStart.x - aStart.x;
    const dy = bStart.y - aStart.y;
    const t = (dx * by - dy * bx) / cross;
    const u = (dx * ay - dy * ax) / cross;

    if (t < 0 || t > 1 || u < 0 || u > 1) {
        return null;
    }

    return {
        x: aStart.x + t * ax,
        y: aStart.y + t * ay,
        t,
        u,
    };
}

export function getNearestIntersectionOnSegment(start, end, segments = []) {
    let nearest = null;

    for (const segment of segments) {
        const hit = intersectLineSegments(start, end, segment.start, segment.end);
        if (!hit) continue;
        if (!nearest || hit.t < nearest.t) {
            nearest = hit;
        }
    }

    return nearest;
}
