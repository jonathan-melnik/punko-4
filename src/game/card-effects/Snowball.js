// -------------------------------------------------
// Snowball - Bouncing projectile that applies damage + slow.
// -------------------------------------------------

import { versionsConfig } from "../../config/game-config.js";
import { CardId, getCardLevelConfig } from "../../config/card-data.js";
import { getPunkoBaseDamage } from "../../config/damage-config.js";
import { gameConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

const STAR_TO_SKIN = {
    1: "Mini",
    2: "Normal",
    3: "Mega",
};

const BOUNDARY_MARGIN = 120;
const LIFETIME_MS = 20000;
const SPEED = 260;
const ENEMY_HIT_COOLDOWN_MS = 500;
const ROTATION_OFFSET = Math.PI / 2;
const DEBUG_HIT_RADIUS = false;

const BASE_HIT_RADIUS = 25;
const HIT_RADIUS_PER_STAR = 5;
const BASE_SCALE = 0.5;
const SCALE_PER_STAR = 0.1;

export class Snowball {
    constructor(scene, startX, startY, starCount = 1) {
        this.scene = scene;
        this.x = startX;
        this.y = startY;
        this.startX = startX;
        this.startY = startY;
        this.starCount = Math.max(1, Math.min(3, starCount));
        this.spine = null;
        this.hitRadiusDebugGraphics = null;
        this.isActive = true;
        this.damage = 0;
        this.slowStrength = 0;
        this.slowDurationMs = 10000;
        this.hitRadius = this.getHitRadiusForStarCount(this.starCount);
        this.scale = this.getScaleForStarCount(this.starCount);
        this.enemyHitRadius = versionsConfig.values?.enemies?.hitRadius ?? 0;
        this.lastEnemyHitAt = new WeakMap();
        this.directionX = 1;
        this.directionY = -1;
        this.elapsedMs = 0;

        this.refreshStatsFromLevel();
    }

    create() {
        this.spine = this.scene.spineManager.createSpine(
            this.startX,
            this.startY,
            "snowball-data",
            "all-atlas",
            "idle",
            true
        );
        this.spine.setScale(this.scale);
        this.spine.setDepth(WORLD_DEPTH.SNOWBALL);
        this.spine.skeleton.setSkinByName("Normal");
        if (DEBUG_HIT_RADIUS) {
            this.hitRadiusDebugGraphics = this.scene.add.graphics();
            this.hitRadiusDebugGraphics.setDepth(WORLD_DEPTH.SNOWBALL + 0.01);
            this.hitRadiusDebugGraphics.lineStyle(2, 0x00e5ff, 0.9);
            this.hitRadiusDebugGraphics.strokeCircle(0, 0, this.hitRadius);
        }
        this.respawnAtRandomPositionAndDirection();
    }

    syncSpritePosition() {
        if (this.spine) {
            this.spine.setPosition(this.x, this.y);
        }
        if (this.hitRadiusDebugGraphics) {
            this.hitRadiusDebugGraphics.setPosition(this.x, this.y);
        }
    }

    syncRotationToDirection() {
        if (!this.spine) return;
        const rotation = Math.atan2(this.directionY, this.directionX) + ROTATION_OFFSET;
        this.spine.setRotation(rotation);
    }

    refreshStatsFromLevel() {
        const levelConfig = getCardLevelConfig(CardId.Snowball, this.starCount) ?? {};
        this.damage = levelConfig.damage ?? getPunkoBaseDamage();
        // Keep backward compatibility with older configs using slowPct.
        this.slowStrength = Math.max(0, levelConfig.slowStrength ?? levelConfig.slowPct ?? 1);
        this.slowDurationMs = Math.max(1000, levelConfig.slowDurationMs ?? 10000);
    }

    setStarCount(starCount) {
        this.starCount = Math.max(1, Math.min(3, starCount));
        this.refreshStatsFromLevel();
        if (this.spine?.skeleton) {
            this.scale = this.getScaleForStarCount(this.starCount);
            this.spine.setScale(this.scale);
            this.hitRadius = this.getHitRadiusForStarCount(this.starCount);
        }
    }

    getScaleForStarCount(starCount) {
        return BASE_SCALE + (starCount - 1) * SCALE_PER_STAR;
    }

    getHitRadiusForStarCount(starCount) {
        return BASE_HIT_RADIUS + (starCount - 1) * HIT_RADIUS_PER_STAR;
    }

    getBoundary() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        return {
            left: -BOUNDARY_MARGIN,
            right: width + BOUNDARY_MARGIN,
            top: -BOUNDARY_MARGIN,
            bottom: height - 130,
            viewportLeft: 0,
            viewportRight: width,
            viewportTop: 0,
            viewportBottom: height,
        };
    }

    getRandomSpawnPointOutsideViewport() {
        const boundary = this.getBoundary();
        const side = Math.floor(Math.random() * 4);
        if (side === 0) {
            return {
                x: boundary.left + Math.random() * (boundary.viewportLeft - boundary.left),
                y: boundary.top + Math.random() * (boundary.bottom - boundary.top),
            };
        }
        if (side === 1) {
            return {
                x: boundary.viewportRight + Math.random() * (boundary.right - boundary.viewportRight),
                y: boundary.top + Math.random() * (boundary.bottom - boundary.top),
            };
        }
        if (side === 2) {
            return {
                x: boundary.left + Math.random() * (boundary.right - boundary.left),
                y: boundary.top + Math.random() * (boundary.viewportTop - boundary.top),
            };
        }
        return {
            x: boundary.left + Math.random() * (boundary.right - boundary.left),
            y: boundary.viewportBottom + Math.random() * (boundary.bottom - boundary.viewportBottom),
        };
    }

    pickRandom45DegreeDirection() {
        const options = [
            { x: 1, y: 1 },
            { x: 1, y: -1 },
            { x: -1, y: 1 },
            { x: -1, y: -1 },
        ];
        const picked = options[Math.floor(Math.random() * options.length)];
        const invSqrt2 = 1 / Math.sqrt(2);
        this.directionX = picked.x * invSqrt2;
        this.directionY = picked.y * invSqrt2;
    }

    respawnAtRandomPositionAndDirection() {
        const point = this.getRandomSpawnPointOutsideViewport();
        this.x = point.x;
        this.y = point.y;
        this.startX = this.x;
        this.startY = this.y;
        this.elapsedMs = 0;
        this.lastEnemyHitAt = new WeakMap();
        this.pickRandom45DegreeDirection();
        this.syncRotationToDirection();
        this.syncSpritePosition();
    }

    updateMovement(delta) {
        const boundary = this.getBoundary();
        const deltaSeconds = delta / 1000;
        this.x += this.directionX * SPEED * deltaSeconds;
        this.y += this.directionY * SPEED * deltaSeconds;

        if (this.x < boundary.left) {
            this.x = boundary.left + (boundary.left - this.x);
            this.directionX = Math.abs(this.directionX);
        } else if (this.x > boundary.right) {
            this.x = boundary.right - (this.x - boundary.right);
            this.directionX = -Math.abs(this.directionX);
        }

        if (this.y < boundary.top) {
            this.y = boundary.top + (boundary.top - this.y);
            this.directionY = Math.abs(this.directionY);
        } else if (this.y > boundary.bottom) {
            this.y = boundary.bottom - (this.y - boundary.bottom);
            this.directionY = -Math.abs(this.directionY);
        }

        this.syncRotationToDirection();
        this.syncSpritePosition();
    }

    update(delta) {
        if (!this.isActive || !this.spine) return;
        this.elapsedMs += delta;
        if (this.elapsedMs >= LIFETIME_MS) {
            this.spine.setVisible(false);
            this.respawnAtRandomPositionAndDirection();
            this.spine.setVisible(true);
        }

        this.updateMovement(delta);
        this.applyEnemyDamage();
    }

    applyEnemyDamage() {
        const now = this.scene?.time?.now ?? 0;
        const enemies = this.scene.enemyManager?.getEnemies?.() ?? [];
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
            const lastHitAt = this.lastEnemyHitAt.get(enemy) ?? -Infinity;
            if (now - lastHitAt < ENEMY_HIT_COOLDOWN_MS) continue;
            const dx = enemy.spine.x - this.x;
            const dy = enemy.spine.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= this.hitRadius + this.enemyHitRadius) {
                this.lastEnemyHitAt.set(enemy, now);
                if (typeof enemy.applySlow === "function") {
                    enemy.applySlow(this.slowStrength, this.slowDurationMs);
                }
                enemy.onHit(this.damage);
            }
        }
    }

    destroy() {
        if (this.hitRadiusDebugGraphics) {
            this.hitRadiusDebugGraphics.destroy();
            this.hitRadiusDebugGraphics = null;
        }
        if (this.spine) {
            this.spine.destroy();
            this.spine = null;
        }
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }
}
