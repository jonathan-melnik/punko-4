// -------------------------------------------------
// CollisionShooter - No target; shoots in a direction. Whatever the projectile overlaps gets damaged once per shot.
// Owns CollisionProjectiles. Uses same cooldown/delay as targeted for balance.
// -------------------------------------------------

import { versionsConfig } from "../../config/game-config.js";
import { CollisionProjectile } from "./CollisionProjectile.js";

export class CollisionShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => {});

        this.shootTimer = 0;
        this.projectiles = [];
        this._destroyed = false;
        this.gameTime = 0;
        this.pendingSpawns = [];
        this.pendingBurstShots = [];
        this.burstStartPos = null;
    }

    getCooldown() {
        return versionsConfig.values?.punko?.cooldowns?.shotgun || 1000;
    }

    getProjectileDelay() {
        return 105;
    }

    /**
     * Try to shoot in the direction of the nearest enemy. Schedules projectile spawn at gameTime + delay (pause-safe).
     * @param {{ x: number, y: number }} punkoPosition
     * @param {number} angleOffset - Radians to add to direction
     * @param {{ playAnimation?: boolean }} options - playAnimation: false to skip onRequestShoot (e.g. 2nd/3rd in burst)
     * @returns {boolean} true if a shot was scheduled
     */
    tryShoot(punkoPosition, angleOffset = 0, options = {}) {
        const enemies = this.enemyManager.getEnemies();
        if (enemies.length === 0) return false;

        let nearest = null;
        let nearestDist = Infinity;
        for (const enemy of enemies) {
            if (!enemy?.sprite || enemy.isDead) continue;
            const dx = enemy.sprite.x - punkoPosition.x;
            const dy = enemy.sprite.y - punkoPosition.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < nearestDist) {
                nearestDist = d;
                nearest = enemy;
            }
        }
        if (!nearest?.sprite) return false;

        const dx = nearest.sprite.x - punkoPosition.x;
        const dy = nearest.sprite.y - punkoPosition.y;
        const directionAngle = Math.atan2(dy, dx) + angleOffset;
        const facingRight = dx >= 0;

        if (options.playAnimation !== false) {
            this.onRequestShoot({ facingRight, playAttackAnimation: true });
        }

        this.pendingSpawns.push({
            spawnAtGameTime: this.gameTime + this.getProjectileDelay(),
            x: punkoPosition.x,
            y: punkoPosition.y,
            directionAngle,
        });

        return true;
    }

    /**
     * @param {number} delta - Time delta in milliseconds
     * @param {{ x: number, y: number }} punkoPosition
     * @param {boolean} shootingEnabled
     */
    update(delta, punkoPosition, shootingEnabled) {
        this.gameTime += delta;

        if (shootingEnabled) {
            while (this.pendingBurstShots.length > 0 && this.gameTime >= this.pendingBurstShots[0].spawnAtGameTime) {
                const next = this.pendingBurstShots.shift();
                if (this.burstStartPos) {
                    this.tryShoot(this.burstStartPos, next.angleOffset, { playAnimation: true });
                }
            }

            const enemies = this.enemyManager.getEnemies();
            const shotgunOffset = { x: 0, y: -35 };
            const initPos = { x: punkoPosition.x + shotgunOffset.x, y: punkoPosition.y + shotgunOffset.y };
            if (enemies.length > 0) {
                this.shootTimer += delta;
                if (this.shootTimer >= this.getCooldown()) {
                    this.burstStartPos = { x: initPos.x, y: initPos.y };
                    this.tryShoot(initPos, (-5 * Math.PI) / 180);
                    this.pendingBurstShots.push(
                        { spawnAtGameTime: this.gameTime + 100, angleOffset: 0 },
                        { spawnAtGameTime: this.gameTime + 200, angleOffset: (5 * Math.PI) / 180 }
                    );
                    this.shootTimer = 0;
                }
            } else {
                this.shootTimer = 0;
            }
        }

        while (this.pendingSpawns.length > 0 && this.gameTime >= this.pendingSpawns[0].spawnAtGameTime) {
            const next = this.pendingSpawns.shift();
            const p = new CollisionProjectile(this.scene, next.x, next.y, next.directionAngle, this.enemyManager);
            p.create();
            this.projectiles.push(p);
        }

        this.projectiles.forEach(p => {
            if (p.isActive) p.update(delta);
        });
        this.projectiles = this.projectiles.filter(p => !p.shouldRemove());
    }

    destroy() {
        this._destroyed = true;
        this.pendingSpawns = [];
        this.pendingBurstShots = [];
        this.projectiles.forEach(p => p.destroy());
        this.projectiles = [];
    }
}
