import { WORLD_DEPTH } from "../../config/depth-config.js";
import { getRectangleSegments } from "../../utils/line-intersections.js";
import { BlockerZombieVisual } from "./BlockerZombieVisual.js";

const BLOCKER_BASE_COLOR = 0x3fc5ff;
const BLOCKER_HIT_COLOR = 0xff9a3c;
const BLOCKER_HIT_SCALE = 1.14;
const BLOCKER_HIT_ANIMATION_MS = 60;

const BLOCKER_ZOMBIE_TYPES = ["M", "F", "B"];

export class BlockerEntity {
    constructor(scene, { rect, grid, cellHealth, index }) {
        this.scene = scene;
        this.rect = rect;
        this.grid = grid;
        this.index = index;
        this.cellHealth = [...cellHealth];
        this.health = this.sumCellHealth();
        this.maxHealth = this.health;
        this.destroyed = false;
        this.hitTween = null;
        this.shape = null;
        this.zombieType = this.pickZombieType();
        this.zombies = [];

        this.createShape();
        this.createZombieStack();
    }

    createShape() {
        this.shape = this.scene.shapeManager.addRectangle({
            x: this.rect.x + this.rect.width / 2,
            y: this.rect.y + this.rect.height / 2,
            width: this.rect.width,
            height: this.rect.height,
            fillColor: BLOCKER_BASE_COLOR,
            fillAlpha: 0.2,
            depth: WORLD_DEPTH.PUNKO,
        });
        this.shape.setStrokeStyle?.(2, BLOCKER_BASE_COLOR, 0.85);
    }

    createZombieStack() {
        const zombieCount = Math.max(0, this.health);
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

    getZombiePositions(count) {
        const positions = [];
        const aspect = this.rect.width / Math.max(1, this.rect.height);
        const cols = Math.max(1, Math.ceil(Math.sqrt(count * aspect)));
        const rows = Math.max(1, Math.ceil(count / cols));
        const horizontalPadding = Math.max(6, this.rect.width * 0.1);
        const verticalPadding = Math.max(6, this.rect.height * 0.12);
        const usableWidth = Math.max(1, this.rect.width - horizontalPadding * 2);
        const usableHeight = Math.max(1, this.rect.height - verticalPadding * 2);

        for (let i = 0; i < count; i++) {
            const row = Math.floor(i / cols);
            const col = i % cols;
            const x = this.rect.x + horizontalPadding + ((col + 0.5) / cols) * usableWidth;
            const y = this.rect.y + verticalPadding + ((row + 0.5) / rows) * usableHeight;
            positions.push({ x, y });
        }
        return positions;
    }

    pickZombieType() {
        const index = Math.floor(Math.random() * BLOCKER_ZOMBIE_TYPES.length);
        return BLOCKER_ZOMBIE_TYPES[index] ?? "M";
    }

    getCollisionSegments() {
        if (this.destroyed || this.health <= 0) return [];
        return getRectangleSegments(this.rect).map(segment => ({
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
        if (Number.isInteger(cellIndex) && this.cellHealth[cellIndex] > 0) {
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
        this.removeOneZombie();
        if (this.health <= 0) {
            this.animateHit(() => {
                this.destroyed = true;
                this.shape?.destroy?.();
                this.shape = null;
                this.hitTween = null;
            });
            return { destroyed: true, damaged: true };
        }
        this.animateHit();
        return { destroyed: false, damaged: true };
    }

    removeOneZombie() {
        for (let i = this.zombies.length - 1; i >= 0; i--) {
            const zombie = this.zombies[i];
            if (!zombie || zombie.destroyed || zombie.isDying) continue;
            zombie.playDieAndDestroy(() => {
                this.zombies = this.zombies.filter(item => item !== zombie);
            });
            return;
        }
    }

    getCellIndexForHit(hitPoint) {
        if (!hitPoint || !this.grid) return -1;
        const { colSpan = 1, rowSpan = 1 } = this.grid;
        const localX = hitPoint.x - this.rect.x;
        const localY = hitPoint.y - this.rect.y;
        if (localX < 0 || localY < 0 || this.rect.width <= 0 || this.rect.height <= 0) {
            return -1;
        }
        const cellX = Math.min(colSpan - 1, Math.max(0, Math.floor((localX / this.rect.width) * colSpan)));
        const cellY = Math.min(rowSpan - 1, Math.max(0, Math.floor((localY / this.rect.height) * rowSpan)));
        return cellY * colSpan + cellX;
    }

    animateHit(onComplete = null) {
        const shape = this.shape;
        if (!shape || !shape.active) {
            onComplete?.();
            return;
        }
        this.hitTween?.stop?.();
        shape.setScale(1, 1);
        const healthRatio = this.maxHealth > 0 ? this.health / this.maxHealth : 0;
        const baseFillAlpha = 0.08 + healthRatio * 0.24;
        const baseStrokeAlpha = 0.4 + healthRatio * 0.45;
        const colorState = { t: 0 };

        this.hitTween = this.scene.tweens.add({
            targets: [shape, colorState],
            scaleX: BLOCKER_HIT_SCALE,
            scaleY: BLOCKER_HIT_SCALE,
            t: 1,
            duration: BLOCKER_HIT_ANIMATION_MS,
            ease: "Quad.easeOut",
            yoyo: true,
            onUpdate: () => {
                const color = this.lerpHexColor(BLOCKER_BASE_COLOR, BLOCKER_HIT_COLOR, colorState.t);
                shape.setFillStyle(color, baseFillAlpha);
                shape.setStrokeStyle?.(2, color, baseStrokeAlpha);
            },
            onComplete: () => {
                shape.setScale(1, 1);
                shape.setFillStyle(BLOCKER_BASE_COLOR, baseFillAlpha);
                shape.setStrokeStyle?.(2, BLOCKER_BASE_COLOR, baseStrokeAlpha);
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
        this.shape?.destroy?.();
        this.shape = null;
        for (const zombie of this.zombies) {
            zombie?.destroy?.();
        }
        this.zombies = [];
    }
}
