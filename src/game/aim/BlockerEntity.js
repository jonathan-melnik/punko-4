import { WORLD_DEPTH } from "../../config/depth-config.js";
import { BlockerZombieVisual } from "./BlockerZombieVisual.js";
import { getVisualZombieCapacityFromRelativeCells } from "./blocker-shapes.js";

const BLOCKER_BASE_COLOR = 0x3fc5ff;
const BLOCKER_HIT_COLOR = 0xff9a3c;
const BLOCKER_HIT_SCALE = 1.14;
const BLOCKER_HIT_ANIMATION_MS = 60;

const BLOCKER_ZOMBIE_TYPES = ["M", "F", "B"];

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
    constructor(scene, { rect, cellRects, relativeCells, cellHealth, boundarySegments, index }) {
        this.scene = scene;
        this.rect = rect;
        this.cellRects = cellRects;
        this.relativeCells = relativeCells;
        this.boundarySegments = boundarySegments;
        this.index = index;
        this.cellHealth = [...cellHealth];
        this.health = this.sumCellHealth();
        this.maxHealth = this.health;
        this.destroyed = false;
        this.hitTween = null;
        this.cellShapes = [];
        this.healthText = null;
        this.zombieType = this.pickZombieType();
        this.zombies = [];
        this.visualZombieCapacity = getVisualZombieCapacityFromRelativeCells(relativeCells);

        this.createShape();
        this.createHealthLabel();
        this.createZombieStack();
    }

    createShape() {
        for (const cr of this.cellRects) {
            const shape = this.scene.shapeManager.addRectangle({
                x: cr.x + cr.width / 2,
                y: cr.y + cr.height / 2,
                width: cr.width,
                height: cr.height,
                fillColor: BLOCKER_BASE_COLOR,
                fillAlpha: 0.2,
                depth: WORLD_DEPTH.PUNKO,
            });
            shape.setStrokeStyle?.(2, BLOCKER_BASE_COLOR, 0.85);
            this.cellShapes.push(shape);
        }
    }

    createHealthLabel() {
        const fontSize = 50;
        this.healthText = this.scene.textManager.addText({
            text: String(this.health),
            x: this.rect.x + this.rect.width / 2,
            y: this.rect.y + fontSize * 0.55,
            fontSize: `${fontSize}px`,
            fill: "#ffffff",
            strokeColor: "#000000",
            strokeThickness: Math.max(3, Math.round(fontSize * 0.15)),
            align: "center",
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PUNKO + 0.5,
            scale: 0.5,
        });
    }

    updateHealthLabel() {
        if (this.healthText && this.healthText.active) {
            this.healthText.setText(String(this.health));
        }
    }

    createZombieStack() {
        const zombieCount = getTargetZombieCountFromHealth(this.health, this.maxHealth, this.visualZombieCapacity);
        if (zombieCount <= 0) return;
        const positions = this.getZombiePositions(zombieCount);
        for (const position of positions) {
            const zombie = new BlockerZombieVisual(this.scene, {
                x: position.x,
                y: position.y,
                type: this.zombieType,
            });
            this.zombies.push(zombie);
        }
    }

    /**
     * Wide / landscape rects: one horizontal row. Tall / portrait (e.g. 1×2): one vertical column.
     */
    getZombiePositions(count) {
        const positions = [];
        const horizontalPadding = Math.max(6, this.rect.width * 0.1);
        const verticalPadding = Math.max(6, this.rect.height * 0.12);
        const usableWidth = Math.max(1, this.rect.width - horizontalPadding * 2);
        const usableHeight = Math.max(1, this.rect.height - verticalPadding * 2);
        const aspect = this.rect.width / Math.max(1e-6, this.rect.height);
        const useColumn = count > 1 && aspect < 1;

        if (useColumn) {
            const x = this.rect.x + horizontalPadding + usableWidth * 0.5;
            for (let i = 0; i < count; i++) {
                const y = this.rect.y + verticalPadding + ((i + 0.5) / count) * usableHeight;
                positions.push({ x, y });
            }
            return positions;
        }

        const y = this.rect.y + verticalPadding + usableHeight * 0.5;
        for (let i = 0; i < count; i++) {
            const x = this.rect.x + horizontalPadding + ((i + 0.5) / count) * usableWidth;
            positions.push({ x, y });
        }
        return positions;
    }

    /** Drops zombie visuals until count matches health ratio (may remove several in one hit). */
    syncZombiesToHealth() {
        const target = getTargetZombieCountFromHealth(this.health, this.maxHealth, this.visualZombieCapacity);
        while (true) {
            const active = this.zombies.filter(z => z && !z.destroyed && !z.isDying);
            if (active.length <= target) break;
            let removed = false;
            for (let i = this.zombies.length - 1; i >= 0; i--) {
                const z = this.zombies[i];
                if (z && !z.destroyed && !z.isDying) {
                    z.playDieAndDestroy(() => {
                        this.zombies = this.zombies.filter(item => item !== z);
                    });
                    removed = true;
                    break;
                }
            }
            if (!removed) break;
        }
    }

    pickZombieType() {
        const index = Math.floor(Math.random() * BLOCKER_ZOMBIE_TYPES.length);
        return BLOCKER_ZOMBIE_TYPES[index] ?? "M";
    }

    getCollisionSegments() {
        if (this.destroyed || this.health <= 0) return [];
        return this.boundarySegments.map(segment => ({
            ...segment,
            type: "blocker",
            blockerIndex: this.index,
        }));
    }

    applyHit(hitPoint) {
        if (this.destroyed || this.health <= 0) {
            return { destroyed: this.destroyed, damaged: false };
        }
        const cellIndex = this.getCellIndexForHit(hitPoint);
        let damaged = false;
        if (Number.isInteger(cellIndex) && cellIndex >= 0 && this.cellHealth[cellIndex] > 0) {
            this.cellHealth[cellIndex] -= 1;
            damaged = true;
        } else {
            for (let i = 0; i < this.cellHealth.length; i++) {
                if (this.cellHealth[i] > 0) {
                    this.cellHealth[i] -= 1;
                    damaged = true;
                    break;
                }
            }
        }

        if (!damaged) return { destroyed: this.destroyed, damaged: false };

        this.health = this.sumCellHealth();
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
            return { destroyed: true, damaged: true };
        }
        this.animateHit();
        return { destroyed: false, damaged: true };
    }

    getCellIndexForHit(hitPoint) {
        if (!hitPoint) return -1;
        for (let i = 0; i < this.cellRects.length; i++) {
            const r = this.cellRects[i];
            if (
                hitPoint.x >= r.x &&
                hitPoint.x <= r.x + r.width &&
                hitPoint.y >= r.y &&
                hitPoint.y <= r.y + r.height
            ) {
                return i;
            }
        }
        return -1;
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
        const healthRatio = this.maxHealth > 0 ? this.health / this.maxHealth : 0;
        const baseFillAlpha = 0.08 + healthRatio * 0.24;
        const baseStrokeAlpha = 0.4 + healthRatio * 0.45;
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
                const color = this.lerpHexColor(BLOCKER_BASE_COLOR, BLOCKER_HIT_COLOR, colorState.t);
                for (const shape of shapes) {
                    if (shape.active) {
                        shape.setFillStyle(color, baseFillAlpha);
                        shape.setStrokeStyle?.(2, color, baseStrokeAlpha);
                    }
                }
            },
            onComplete: () => {
                for (const shape of shapes) {
                    if (shape.active) {
                        shape.setScale(1, 1);
                        shape.setFillStyle(BLOCKER_BASE_COLOR, baseFillAlpha);
                        shape.setStrokeStyle?.(2, BLOCKER_BASE_COLOR, baseStrokeAlpha);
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

    sumCellHealth() {
        return this.cellHealth.reduce((sum, value) => sum + Math.max(0, value || 0), 0);
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.hitTween?.stop?.();
        this.hitTween = null;
        this.destroyCellShapes();
        this.healthText?.destroy?.();
        this.healthText = null;
        for (const zombie of this.zombies) {
            zombie?.destroy?.();
        }
        this.zombies = [];
    }
}
