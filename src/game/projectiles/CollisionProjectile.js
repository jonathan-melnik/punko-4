// -------------------------------------------------
// CollisionProjectile - No target; moves in a direction and damages any enemy it overlaps.
// Each enemy can only be damaged once per shot (hitEnemies Set).
// -------------------------------------------------

import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementStraightDirection } from "../projectile-movement/ProjectileMovementStraightDirection.js";
import { versionsConfig } from "../../config/game-config.js";
import { getPunkoBaseDamage } from "../../config/damage-config.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

export class CollisionProjectile {
    constructor(scene, startX, startY, direction, enemyManager, options = {}) {
        this.scene = scene;
        this.x = startX;
        this.y = startY;
        this.sprite = null;
        this.startX = startX;
        this.startY = startY;
        this.enemyManager = enemyManager;
        /** Direction: number (radians) or { directionX, directionY } */
        this.direction = direction;
        this.hitEnemies = new Set();
        this.isActive = true;
        this.damage = options.damage ?? getPunkoBaseDamage();
        this.hitRadius = options.hitRadius ?? versionsConfig.values?.punko?.hitRadius ?? 8;
        this.enemyHitRadius = options.enemyHitRadius ?? versionsConfig.values?.enemies?.hitRadius ?? 0;
        this.trailOptions = options.trail ?? null;
        /** When false, projectile is destroyed after damaging the first enemy. Default true (piercing). */
        this.traverseEnemies = options.traverseEnemies !== false;

        const movementConfig =
            typeof direction === "number"
                ? { directionAngle: direction }
                : { directionX: direction.directionX, directionY: direction.directionY };
        this.movement = new ProjectileMovementStraightDirection(this, {
            ...movementConfig,
            speed: options.speed ?? 450,
            spriteAngleOffset: -Math.PI / 2,
        });
    }

    create() {
        this.sprite = this.scene.imageManager.addImageWithConfig({
            assetKey: "bullet",
            x: this.startX,
            y: this.startY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PROJECTILE,
            scale: 0.4,
        });

        const trailConfig = {
            scene: this.scene,
            depth: WORLD_DEPTH.PROJECTILE_TRAIL_SHOTGUN,
            color: 0xfff8dc,
            tailWidth: 0,
            bodyWidth: 2,
            headWidth: 2.5,
        };
        if (this.trailOptions) Object.assign(trailConfig, this.trailOptions);
        this.trail = new ProjectileTrail(trailConfig);

        this.movement.setup();
    }

    /**
     * Sync sprite position from logical position (this.x, this.y).
     * Call after updating this.x or this.y.
     */
    syncSpritePosition() {
        if (this.sprite) {
            this.sprite.setPosition(this.x, this.y);
        }
    }

    update(delta) {
        if (!this.isActive || !this.sprite) return;

        if (this.movement.isComplete()) {
            this.destroy();
            return;
        }

        this.movement.update(delta);

        if (this.movement.isComplete()) {
            this.destroy();
            return;
        }

        const enemies = this.enemyManager.getEnemies();
        for (const enemy of enemies) {
            if (!enemy || !enemy.spine || enemy.isDead || !enemy.isActive) continue;
            if (this.hitEnemies.has(enemy)) continue;
            const dx = enemy.spine.x - this.x;
            const dy = enemy.spine.y - this.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const hitThreshold = this.hitRadius + this.enemyHitRadius;
            if (distance <= hitThreshold) {
                this.hitEnemies.add(enemy);
                enemy.onHit(this.damage);
                if (!this.traverseEnemies) {
                    this.destroy();
                    return;
                }
            }
        }

        if (this.trail) {
            this.trail.update(delta, this.x, this.y);
        }
    }

    destroy() {
        if (this.trail) {
            this.trail.destroy();
            this.trail = null;
        }
        if (this.sprite) {
            this.sprite.destroy();
            this.sprite = null;
        }
        this.isActive = false;
    }

    shouldRemove() {
        return !this.isActive;
    }
}
