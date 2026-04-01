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

export function intersectLineSegmentWithCircle(start, end, center, radius, epsilon = EPSILON) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const fx = start.x - center.x;
    const fy = start.y - center.y;

    const a = dx * dx + dy * dy;
    if (a < epsilon) return null;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - radius * radius;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;

    const sqrtDisc = Math.sqrt(discriminant);
    const t1 = (-b - sqrtDisc) / (2 * a);
    const t2 = (-b + sqrtDisc) / (2 * a);
    let t = null;
    if (t1 >= 0 && t1 <= 1) t = t1;
    else if (t2 >= 0 && t2 <= 1) t = t2;
    if (t === null) return null;

    const x = start.x + dx * t;
    const y = start.y + dy * t;
    const nx = x - center.x;
    const ny = y - center.y;
    const nLen = Math.hypot(nx, ny);
    if (nLen < epsilon) {
        return { x, y, t, normalX: 0, normalY: -1 };
    }
    return { x, y, t, normalX: nx / nLen, normalY: ny / nLen };
}

function intersectLineSegmentWithPolygon(start, end, vertices) {
    if (!Array.isArray(vertices) || vertices.length < 2) return null;
    let nearest = null;
    for (let i = 0; i < vertices.length; i++) {
        const a = vertices[i];
        const b = vertices[(i + 1) % vertices.length];
        const hit = intersectLineSegments(start, end, a, b);
        if (!hit) continue;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const edgeLen = Math.hypot(ex, ey);
        if (edgeLen < EPSILON) continue;
        const normalX = -ey / edgeLen;
        const normalY = ex / edgeLen;
        const candidate = { ...hit, normalX, normalY };
        if (!nearest || candidate.t < nearest.t) {
            nearest = candidate;
        }
    }
    return nearest;
}

export function getNearestIntersectionOnBodies(start, end, bodies = []) {
    let nearest = null;
    for (const body of bodies) {
        if (!body) continue;
        const parts = Array.isArray(body.parts) && body.parts.length > 1 ? body.parts.slice(1) : [body];
        for (const part of parts) {
            let hit = null;
            if (Number.isFinite(part.circleRadius) && part.circleRadius > 0) {
                hit = intersectLineSegmentWithCircle(start, end, part.position, part.circleRadius);
            } else {
                hit = intersectLineSegmentWithPolygon(start, end, part.vertices);
            }
            if (!hit) continue;
            const candidate = { ...hit, body, part };
            if (!nearest || candidate.t < nearest.t) {
                nearest = candidate;
            }
        }
    }
    return nearest;
}
