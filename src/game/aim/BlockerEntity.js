import Phaser from "phaser";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { gameConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { BlockerZombieVisual } from "./BlockerZombieVisual.js";
import { BlockerPrizeVisual } from "./BlockerPrizeVisual.js";
import { getPrimaryBoundaryLoopFromSegments } from "./blocker-shapes.js";
import {
    BlockerShapeId,
    getBlockerHealthLabelOffset,
    getBlockerShapeIdFromCells,
    getZombieLayoutCapacity,
    getZombieWorldPositions,
} from "./blocker-shape-catalog.js";

const BLOCKER_BASE_COLOR = 0x40ff00;
const BLOCKER_FILL_ALPHA = 0.3;
const BLOCKER_STROKE_ALPHA = 0.8;
const BLOCKER_HIT_COLOR = 0xff9a3c;
const BOSS_BLOCKER_BASE_COLOR = 0xd62828;
const BOSS_BLOCKER_FILL_ALPHA = 0.42;
const BOSS_BLOCKER_STROKE_ALPHA = 0.95;
const BOSS_BLOCKER_HIT_COLOR = 0xff6b6b;
const PRIZE_BLOCKER_BASE_COLOR = 0xFFAE00;
const PRIZE_BLOCKER_FILL_ALPHA = 0.6;
const PRIZE_BLOCKER_STROKE_ALPHA = 1;
const PRIZE_BLOCKER_HIT_COLOR = 0xffb347;
const BLOCKER_HIT_SCALE = 1.14;
const BLOCKER_HIT_ANIMATION_MS = 60;
const BLOCKER_STROKE_WIDTH = 2;
const BLOCKER_CORNER_RADIUS_FACTOR = 0.5;
const MatterLib = Phaser.Physics.Matter.Matter;

// All valid blocker enemy type codes (including editor-only explicit picks).
const BLOCKER_ZOMBIE_TYPES = ["M", "F", "B", "C", "D", "E"];
const BLOCKER_ZOMBIE_TYPE_SET = new Set(BLOCKER_ZOMBIE_TYPES);
// Types eligible for random assignment when no explicit enemyType is provided.
const BLOCKER_RANDOM_ZOMBIE_TYPES = ["M", "F", "B", "C", "D"];
const BLOCKER_BOSS_ZOMBIE_TYPE = "E";
const BLOCKER_PRIZE_TYPES = new Set(["boosters", "jack", "razor", "balls-bomb"]);
const BLOCKER_PRIZE_ALIASES = new Map([
    ["ballsBomb", "balls-bomb"],
]);

function normalizeBlockerPrizeType(prize) {
    if (typeof prize !== "string") return null;
    const normalizedPrize = BLOCKER_PRIZE_ALIASES.get(prize) ?? prize;
    return BLOCKER_PRIZE_TYPES.has(normalizedPrize) ? normalizedPrize : null;
}

function normalizeBlockerZombieType(zombieType) {
    if (typeof zombieType !== "string") return null;
    const normalizedZombieType = zombieType.toUpperCase();
    return BLOCKER_ZOMBIE_TYPE_SET.has(normalizedZombieType) ? normalizedZombieType : null;
}

/**
 * How many zombies should stand given current health. Last zombie remains until health hits 0.
 * Linear map: ceil(health / maxHealth * capacity), clamped to [0, capacity]; at health > 0 at least 1.
 */
function getTargetZombieCountFromHealth(health, maxHealth, capacity) {
    if (health <= 0 || maxHealth <= 0 || capacity <= 0) return 0;
    const scaled = (health / maxHealth) * capacity;
    return Math.min(capacity, Math.max(1, Math.ceil(scaled)));
}

export class BlockerEntity {
    constructor(scene, { rect, cellRects, relativeCells, health, boundarySegments, index, shapeId, prize = null, zombieType = null }) {
        this.scene = scene;
        this.rect = rect;
        this.cellRects = cellRects;
        this.relativeCells = relativeCells;
        this.shapeId = shapeId ?? null;
        this.boundarySegments = boundarySegments;
        this.index = index;
        this.prize = normalizeBlockerPrizeType(prize);
        this.isPrize = this.prize !== null;
        this.health = Math.max(1, Math.floor(Number(health) || 1));
        this.maxHealth = this.health;
        this.destroyed = false;
        this.hitTween = null;
        this.cellShapes = [];
        this.boundaryLoop = getPrimaryBoundaryLoopFromSegments(boundarySegments);
        this.blockCornerRadius = this.computeCornerRadius();
        this.shapeOrigin = {
            x: this.rect.x + this.rect.width / 2,
            y: this.rect.y + this.rect.height / 2,
        };
        this.collisionBody = null;
        this.healthText = null;
        this.zombieType = this.pickZombieType(zombieType);
        this.zombies = [];
        const layoutCapacity = getZombieLayoutCapacity(this.shapeId, relativeCells);
        this.visualZombieCapacity = this.zombieType === BLOCKER_BOSS_ZOMBIE_TYPE ? 1 : layoutCapacity;
        this.blockerVisualShapeId = this.resolveVisualShapeId(relativeCells);

        this.createShape();
        this.createCollisionBody();
        this.createHealthLabel();
        this.createZombieStack();
    }

    createShape() {
        const shape = this.scene.shapeManager.addShape({
            depth: WORLD_DEPTH.SHAPES,
            x: this.shapeOrigin.x,
            y: this.shapeOrigin.y,
        });
        shape.setPosition?.(this.shapeOrigin.x, this.shapeOrigin.y);
        this.cellShapes.push(shape);
        this.renderBlockerShape(this.getBaseColor(), this.getFillAlpha(), this.getBaseColor(), this.getStrokeAlpha());
    }

    getBaseColor() {
        if (this.isBossBlock()) return BOSS_BLOCKER_BASE_COLOR;
        return this.isPrize ? PRIZE_BLOCKER_BASE_COLOR : BLOCKER_BASE_COLOR;
    }

    getFillAlpha() {
        if (this.isBossBlock()) return BOSS_BLOCKER_FILL_ALPHA;
        return this.isPrize ? PRIZE_BLOCKER_FILL_ALPHA : BLOCKER_FILL_ALPHA;
    }

    getStrokeAlpha() {
        if (this.isBossBlock()) return BOSS_BLOCKER_STROKE_ALPHA;
        return this.isPrize ? PRIZE_BLOCKER_STROKE_ALPHA : BLOCKER_STROKE_ALPHA;
    }

    getHitColor() {
        if (this.isBossBlock()) return BOSS_BLOCKER_HIT_COLOR;
        return this.isPrize ? PRIZE_BLOCKER_HIT_COLOR : BLOCKER_HIT_COLOR;
    }

    isBossBlock() {
        return !this.isPrize && this.zombieType === BLOCKER_BOSS_ZOMBIE_TYPE;
    }

    computeCornerRadius() {
        if (!this.cellRects.length) return 0;
        let minSize = Infinity;
        for (const cellRect of this.cellRects) {
            minSize = Math.min(minSize, cellRect.width, cellRect.height);
        }
        if (!Number.isFinite(minSize)) return 0;
        return Math.max(1, minSize * BLOCKER_CORNER_RADIUS_FACTOR);
    }

    resolveVisualShapeId(relativeCells) {
        if (this.shapeId && this.shapeId !== BlockerShapeId.UNKNOWN) {
            return this.shapeId;
        }
        return getBlockerShapeIdFromCells(relativeCells);
    }

    renderBlockerShape(fillColor, fillAlpha, strokeColor, strokeAlpha) {
        const shape = this.cellShapes[0];
        if (!shape || !shape.active) return;
        shape.clear();
        if (
            this.blockerVisualShapeId === BlockerShapeId.CELL_1x1
            || this.blockerVisualShapeId === BlockerShapeId.CIRCLE_2x2
        ) {
            this.renderBlockerCircle(shape, fillColor, fillAlpha, strokeColor, strokeAlpha);
            return;
        }
        const points = this.boundaryLoop;
        if (!points || points.length < 3) return;

        const corners = this.getRoundedCorners(points, this.blockCornerRadius);
        if (!corners.length) return;

        shape.fillStyle(fillColor, fillAlpha);
        shape.lineStyle(BLOCKER_STROKE_WIDTH, strokeColor, strokeAlpha);
        shape.beginPath();
        const firstP2 = this.toShapeLocalPoint(corners[0].p2);
        shape.moveTo(firstP2.x, firstP2.y);
        for (let i = 1; i < corners.length; i++) {
            const corner = corners[i];
            const p1 = this.toShapeLocalPoint(corner.p1);
            const p2 = this.toShapeLocalPoint(corner.p2);
            shape.lineTo(p1.x, p1.y);
            if (corner.rounded) {
                const center = this.toShapeLocalPoint(corner.center);
                shape.arc(
                    center.x,
                    center.y,
                    corner.radius,
                    corner.startAngle,
                    corner.endAngle,
                    corner.anticlockwise,
                );
            } else {
                shape.lineTo(p2.x, p2.y);
            }
        }
        const firstP1 = this.toShapeLocalPoint(corners[0].p1);
        shape.lineTo(firstP1.x, firstP1.y);
        if (corners[0].rounded) {
            const firstCenter = this.toShapeLocalPoint(corners[0].center);
            shape.arc(
                firstCenter.x,
                firstCenter.y,
                corners[0].radius,
                corners[0].startAngle,
                corners[0].endAngle,
                corners[0].anticlockwise,
            );
        } else {
            shape.lineTo(firstP2.x, firstP2.y);
        }
        shape.closePath();
        shape.fillPath();
        shape.strokePath();
    }

    /** Circle centered on `shapeOrigin` (local 0,0), radius inscribed in `this.rect`. */
    renderBlockerCircle(shape, fillColor, fillAlpha, strokeColor, strokeAlpha) {
        const radius = Math.min(this.rect.width, this.rect.height) / 2;
        if (radius < 1) return;
        shape.fillStyle(fillColor, fillAlpha);
        shape.lineStyle(BLOCKER_STROKE_WIDTH, strokeColor, strokeAlpha);
        shape.fillCircle(0, 0, radius);
        shape.strokeCircle(0, 0, radius);
    }

    toShapeLocalPoint(point) {
        return {
            x: point.x - this.shapeOrigin.x,
            y: point.y - this.shapeOrigin.y,
        };
    }

    getRoundedCorners(points, baseRadius) {
        const corners = [];
        const orientation = this.getPolygonSignedArea(points) >= 0 ? 1 : -1;
        for (let i = 0; i < points.length; i++) {
            const prev = points[(i - 1 + points.length) % points.length];
            const curr = points[i];
            const next = points[(i + 1) % points.length];
            const inDx = curr.x - prev.x;
            const inDy = curr.y - prev.y;
            const outDx = next.x - curr.x;
            const outDy = next.y - curr.y;
            const inLen = Math.hypot(inDx, inDy);
            const outLen = Math.hypot(outDx, outDy);
            if (inLen < 1e-6 || outLen < 1e-6) {
                corners.push({ corner: curr, p1: curr, p2: curr, rounded: false });
                continue;
            }
            const inUx = inDx / inLen;
            const inUy = inDy / inLen;
            const outUx = outDx / outLen;
            const outUy = outDy / outLen;
            const cross = inUx * outUy - inUy * outUx;
            const isCollinear = Math.abs(cross) < 1e-6;
            const isConvexForLoop = cross * orientation > 0;
            if (isCollinear || !isConvexForLoop || baseRadius <= 0) {
                corners.push({ corner: curr, p1: curr, p2: curr, rounded: false });
                continue;
            }
            const radius = Math.min(baseRadius, inLen * 0.5, outLen * 0.5);
            const p1 = { x: curr.x - inUx * radius, y: curr.y - inUy * radius };
            const p2 = { x: curr.x + outUx * radius, y: curr.y + outUy * radius };
            const center = {
                x: curr.x + (-inUx + outUx) * radius,
                y: curr.y + (-inUy + outUy) * radius,
            };
            const startAngle = Math.atan2(p1.y - center.y, p1.x - center.x);
            const endAngle = Math.atan2(p2.y - center.y, p2.x - center.x);
            corners.push({
                corner: curr,
                p1,
                p2,
                center,
                radius,
                startAngle,
                endAngle,
                anticlockwise: cross < 0,
                rounded: radius > 1e-6,
            });
        }
        return corners;
    }

    createCollisionBody() {
        const primitives = this.buildCollisionPrimitives();
        if (!primitives.length) {
            this.collisionBody = null;
            return;
        }
        const parts = primitives.map((primitive) => {
            if (primitive.type === "circle") {
                return MatterLib.Bodies.circle(primitive.x, primitive.y, primitive.radius, {
                    isStatic: true,
                });
            }
            return MatterLib.Bodies.rectangle(
                primitive.x + primitive.width * 0.5,
                primitive.y + primitive.height * 0.5,
                primitive.width,
                primitive.height,
                { isStatic: true },
            );
        });
        this.collisionBody = parts.length === 1
            ? parts[0]
            : MatterLib.Body.create({
                isStatic: true,
                parts,
            });
        this.attachCollisionMetadata();
    }

    attachCollisionMetadata() {
        if (!this.collisionBody) return;
        this.collisionBody.plugin = {
            ...(this.collisionBody.plugin || {}),
            colliderType: "blocker",
            blockerIndex: this.index,
        };
    }

    buildCollisionPrimitives() {
        if (!Array.isArray(this.cellRects) || this.cellRects.length === 0) {
            return [];
        }
        if (this.blockerVisualShapeId === BlockerShapeId.CIRCLE_2x2) {
            const radius = Math.min(this.rect.width, this.rect.height) * 0.5;
            if (!Number.isFinite(radius) || radius <= 0) {
                return [];
            }
            return [{
                type: "circle",
                x: this.rect.x + this.rect.width * 0.5,
                y: this.rect.y + this.rect.height * 0.5,
                radius,
            }];
        }
        const radius = this.blockCornerRadius;
        if (!Number.isFinite(radius) || radius <= 0) {
            return [];
        }
        const primitives = [];
        const centerByCellKey = new Map();
        const occupied = new Set();
        for (let i = 0; i < this.relativeCells.length; i++) {
            const [dc, dr] = this.relativeCells[i];
            const rect = this.cellRects[i];
            const cx = rect.x + rect.width * 0.5;
            const cy = rect.y + rect.height * 0.5;
            const key = `${dc},${dr}`;
            occupied.add(key);
            centerByCellKey.set(key, { x: cx, y: cy });
            primitives.push({ type: "circle", x: cx, y: cy, radius });
        }
        for (const [key, center] of centerByCellKey) {
            const [dc, dr] = key.split(",").map(Number);
            const rightKey = `${dc + 1},${dr}`;
            if (occupied.has(rightKey)) {
                const right = centerByCellKey.get(rightKey);
                const minX = Math.min(center.x, right.x);
                const width = Math.abs(right.x - center.x);
                if (width > 1e-6) {
                    primitives.push({
                        type: "rect",
                        x: minX,
                        y: center.y - radius,
                        width,
                        height: radius * 2,
                    });
                }
            }
            const downKey = `${dc},${dr + 1}`;
            if (occupied.has(downKey)) {
                const down = centerByCellKey.get(downKey);
                const minY = Math.min(center.y, down.y);
                const height = Math.abs(down.y - center.y);
                if (height > 1e-6) {
                    primitives.push({
                        type: "rect",
                        x: center.x - radius,
                        y: minY,
                        width: radius * 2,
                        height,
                    });
                }
            }
        }
        return primitives;
    }

    getPolygonSignedArea(points) {
        let area2 = 0;
        for (let i = 0; i < points.length; i++) {
            const a = points[i];
            const b = points[(i + 1) % points.length];
            area2 += a.x * b.y - b.x * a.y;
        }
        return area2 / 2;
    }

    createHealthLabel() {
        const fontSize = 50;
        const labelOffset = getBlockerHealthLabelOffset(this.shapeId, this.relativeCells);
        this.healthText = this.scene.textManager.addText({
            text: String(this.health),
            x: this.rect.x + this.rect.width / 2 + labelOffset.x,
            y: this.rect.y + fontSize * 0.5 + labelOffset.y,
            fontSize: `${fontSize}px`,
            fill: "#ffffff",
            strokeColor: "#000000",
            strokeThickness: Math.max(3, Math.round(fontSize * 0.15)),
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.ENEMY_LAYER + 0.5,
            scale: 0.5,
        });
    }

    updateHealthLabel() {
        if (this.healthText && this.healthText.active) {
            this.healthText.setText(String(this.health));
        }
    }

    createZombieStack() {
        const facingRight = false;//this.isBlockOnRightSide();
        if (this.isPrize) {
            if (this.createPrizeVisual(facingRight)) return;
        }
        const zombieCount = getTargetZombieCountFromHealth(this.health, this.maxHealth, this.visualZombieCapacity);
        if (zombieCount <= 0) return;
        const positions = getZombieWorldPositions({
            shapeId: this.shapeId,
            relativeCells: this.relativeCells,
            count: zombieCount,
            rect: this.rect,
            cellRects: this.cellRects,
        });
        for (const position of positions) {
            const zombie = new BlockerZombieVisual(this.scene, {
                x: position.x,
                y: position.y,
                type: this.zombieType,
                facingRight,
            });
            this.zombies.push(zombie);
        }
    }

    createPrizeVisual(facingRight) {
        const prizeVisualConfig = this.getPrizeVisualConfig();
        if (!prizeVisualConfig) {
            return false;
        }
        if (!this.scene?.cache?.json?.exists?.(prizeVisualConfig.skeletonKey) || !prizeVisualConfig.atlasKey) {
            return false;
        }
        const center = {
            x: this.rect.x + this.rect.width / 2,
            y: this.rect.y + this.rect.height / 2,
        };
        const lootbox = new BlockerPrizeVisual(this.scene, {
            x: center.x,
            y: center.y,
            skeletonKey: prizeVisualConfig.skeletonKey,
            atlasKey: prizeVisualConfig.atlasKey,
            animationName: prizeVisualConfig.animationName,
            scale: prizeVisualConfig.scale,
            offsetX: prizeVisualConfig.offsetX,
            offsetY: prizeVisualConfig.offsetY,
            facingRight,
            destroyOnDieComplete: this.prize !== "boosters",
        });
        this.zombies.push(lootbox);
        return true;
    }

    getPrizeVisualConfig() {
        if (this.prize === "balls-bomb") {
            return {
                skeletonKey: "balls-bomb-data",
                atlasKey: this.getBallsBombAtlasKey(),
                animationName: "idle",
                scale: 0.45,
                offsetX: 0,
                offsetY: -10,
            };
        }
        return {
            skeletonKey: "lootbox-data",
            atlasKey: this.getLootboxAtlasKey(),
            animationName: "walk",
            scale: undefined,
            offsetX: 0,
            offsetY: 10,
        };
    }

    getLootboxAtlasKey() {
        return this.scene?.registry?.get?.("__lootboxAtlasKey") || "all-atlas";
    }

    getBallsBombAtlasKey() {
        return this.scene?.registry?.get?.("__ballsBombAtlasKey")
            || this.scene?.registry?.get?.("__lootboxAtlasKey")
            || "all-atlas";
    }

    isBlockOnRightSide() {
        const blockerCenterX = this.rect.x + this.rect.width / 2;
        const screenCenterX = screenUtils.getDesignWidth() / 2;
        return blockerCenterX >= screenCenterX;
    }

    /** Drops zombie visuals until count matches health ratio (may remove several in one hit). */
    syncZombiesToHealth() {
        const killZombiesOnAnyHealthLoss = gameConfig.blockerZombieDeaths?.killOnAnyBlockerHealthLoss !== false;
        if (!killZombiesOnAnyHealthLoss && this.health > 0) {
            return;
        }
        const target = getTargetZombieCountFromHealth(this.health, this.maxHealth, this.visualZombieCapacity);
        while (true) {
            const active = this.zombies.filter(z => z && !z.destroyed && !z.isDying);
            if (active.length <= target) break;
            let removed = false;
            for (let i = this.zombies.length - 1; i >= 0; i--) {
                const z = this.zombies[i];
                if (z && !z.destroyed && !z.isDying) {
                    const shouldKeepBoostersVisualUntilMenu = this.prize === "boosters" && this.health <= 0;
                    if (shouldKeepBoostersVisualUntilMenu && z instanceof BlockerPrizeVisual) {
                        z.playDieAndDestroy();
                    } else {
                        z.playDieAndDestroy(() => {
                            this.zombies = this.zombies.filter(item => item !== z);
                        });
                    }
                    removed = true;
                    break;
                }
            }
            if (!removed) break;
        }
    }

    finalizeDestroyedBoostersPrizeVisuals() {
        if (this.prize !== "boosters" || this.health > 0) {
            return;
        }
        const remainingVisuals = [];
        for (const visual of this.zombies) {
            if (!visual) {
                continue;
            }
            if (visual instanceof BlockerPrizeVisual) {
                visual.destroy?.();
                continue;
            }
            if (!visual.destroyed) {
                remainingVisuals.push(visual);
            }
        }
        this.zombies = remainingVisuals;
    }

    getBoostersPrizeOpenRemainingDelayMs() {
        if (this.prize !== "boosters" || this.health > 0) {
            return 0;
        }
        let maxRemainingMs = 0;
        for (const visual of this.zombies) {
            if (!(visual instanceof BlockerPrizeVisual)) {
                continue;
            }
            if (visual.destroyed || visual.dieCompleted) {
                continue;
            }
            if (!visual.isDying) {
                visual.playDieAndDestroy(() => {
                    this.zombies = this.zombies.filter(item => item !== visual);
                });
            }
            const remainingMs = Number(visual.getRemainingMsUntilBoostersReveal?.() ?? 0);
            if (Number.isFinite(remainingMs)) {
                maxRemainingMs = Math.max(maxRemainingMs, remainingMs);
            }
        }
        return maxRemainingMs;
    }

    pickZombieType(preferredType = null) {
        const normalizedPreferredType = normalizeBlockerZombieType(preferredType);
        if (normalizedPreferredType) {
            return normalizedPreferredType;
        }
        const index = Math.floor(Math.random() * BLOCKER_RANDOM_ZOMBIE_TYPES.length);
        return BLOCKER_RANDOM_ZOMBIE_TYPES[index] ?? "M";
    }

    getBottomY() {
        return this.rect.y + this.rect.height;
    }

    translateBy(dy) {
        if (!Number.isFinite(dy) || Math.abs(dy) < 1e-6 || this.destroyed || this.health <= 0) return;
        this.rect.y += dy;
        for (const cellRect of this.cellRects) {
            cellRect.y += dy;
        }
        for (const segment of this.boundarySegments) {
            segment.start.y += dy;
            segment.end.y += dy;
        }
        for (const point of this.boundaryLoop) {
            point.y += dy;
        }
        this.shapeOrigin.y += dy;
        if (this.collisionBody) {
            MatterLib.Body.translate(this.collisionBody, { x: 0, y: dy });
        }
        for (const shape of this.cellShapes) {
            shape?.setPosition?.(this.shapeOrigin.x, this.shapeOrigin.y);
        }
        if (this.healthText?.active) {
            this.healthText.y += dy;
        }
        for (const zombie of this.zombies) {
            const spine = zombie?.spine;
            if (spine?.active) {
                spine.y += dy;
            }
        }
    }

    getCollisionSegments() {
        if (this.destroyed || this.health <= 0) return [];
        return this.boundarySegments.map(segment => ({
            ...segment,
            type: "blocker",
            blockerIndex: this.index,
        }));
    }

    getCollisionBody() {
        if (this.destroyed || this.health <= 0) return null;
        return this.collisionBody;
    }

    getPrizeEffectOrigin() {
        const prizeVisual = this.zombies?.find((visual) => visual?.spine?.active);
        const x = Number.isFinite(prizeVisual?.spine?.x)
            ? prizeVisual.spine.x
            : this.rect?.x + (this.rect?.width ?? 0) * 0.5;
        const y = Number.isFinite(prizeVisual?.spine?.y)
            ? prizeVisual.spine.y
            : this.rect?.y + (this.rect?.height ?? 0) * 0.5;
        return { x, y };
    }

    applyHit(hitPoint, damage = 1) {
        void hitPoint;
        const prizeEffectOrigin = this.isPrize ? this.getPrizeEffectOrigin() : null;
        const isBoss = this.zombieType === BLOCKER_BOSS_ZOMBIE_TYPE;
        if (this.destroyed || this.health <= 0) {
            return { destroyed: this.destroyed, damaged: false, prize: this.prize, prizeEffectOrigin, isBoss };
        }
        const appliedDamage = Math.max(1, Math.floor(Number(damage) || 1));
        this.health = Math.max(0, this.health - appliedDamage);
        this.updateHealthLabel();
        this.syncZombiesToHealth();
        if (this.health <= 0) {
            this.animateHit(() => {
                this.destroyed = true;
                this.destroyCellShapes();
                this.healthText?.destroy?.();
                this.healthText = null;
                this.hitTween = null;
            });
            return { destroyed: true, damaged: true, prize: this.prize, prizeEffectOrigin, isBoss };
        }
        this.animateHit();
        return { destroyed: false, damaged: true, prize: this.prize, prizeEffectOrigin, isBoss };
    }

    destroyCellShapes() {
        for (const shape of this.cellShapes) {
            shape?.destroy?.();
        }
        this.cellShapes = [];
    }

    animateHit(onComplete = null) {
        const shapes = this.cellShapes.filter(s => s && s.active);
        if (!shapes.length) {
            onComplete?.();
            return;
        }
        this.hitTween?.stop?.();
        for (const shape of shapes) {
            shape.setScale(1, 1);
        }
        const colorState = { t: 0 };

        this.hitTween = this.scene.tweens.add({
            targets: [...shapes, colorState],
            scaleX: BLOCKER_HIT_SCALE,
            scaleY: BLOCKER_HIT_SCALE,
            t: 1,
            duration: BLOCKER_HIT_ANIMATION_MS,
            ease: "Quad.easeOut",
            yoyo: true,
            onUpdate: () => {
                const color = this.lerpHexColor(this.getBaseColor(), this.getHitColor(), colorState.t);
                for (const shape of shapes) {
                    if (shape.active) {
                        this.renderBlockerShape(color, this.getFillAlpha(), color, this.getStrokeAlpha());
                    }
                }
            },
            onComplete: () => {
                for (const shape of shapes) {
                    if (shape.active) {
                        shape.setScale(1, 1);
                        this.renderBlockerShape(
                            this.getBaseColor(),
                            this.getFillAlpha(),
                            this.getBaseColor(),
                            this.getStrokeAlpha(),
                        );
                    }
                }
                this.hitTween = null;
                onComplete?.();
            },
        });
    }

    lerpHexColor(fromHex, toHex, t) {
        const clampedT = Math.max(0, Math.min(1, t));
        const fromR = (fromHex >> 16) & 255;
        const fromG = (fromHex >> 8) & 255;
        const fromB = fromHex & 255;
        const toR = (toHex >> 16) & 255;
        const toG = (toHex >> 8) & 255;
        const toB = toHex & 255;
        const r = Math.round(fromR + (toR - fromR) * clampedT);
        const g = Math.round(fromG + (toG - fromG) * clampedT);
        const b = Math.round(fromB + (toB - fromB) * clampedT);
        return (r << 16) | (g << 8) | b;
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.hitTween?.stop?.();
        this.hitTween = null;
        this.destroyCellShapes();
        this.healthText?.destroy?.();
        this.healthText = null;
        this.collisionBody = null;
        for (const zombie of this.zombies) {
            zombie?.destroy?.();
        }
        this.zombies = [];
    }

    pauseSpineAnimations(options = null) {
        const keepPrizeAnimations = options?.keepPrizeAnimations === true;
        for (const visual of this.zombies) {
            if (keepPrizeAnimations && visual instanceof BlockerPrizeVisual) {
                continue;
            }
            if (visual?.spine?.animationState) {
                visual.spine.animationState.timeScale = 0;
            }
        }
    }

    resumeSpineAnimations() {
        for (const visual of this.zombies) {
            if (visual?.spine?.animationState) {
                visual.spine.animationState.timeScale = 1;
            }
        }
    }
}
