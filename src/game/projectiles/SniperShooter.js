// -------------------------------------------------
// SniperShooter - Lock-in flow: idle 2s → lock 3s (red line) → piercing shot → idle.
// If target dies during lock, pick new target and reset 3s timer.
// Line is drawn by the Sniper companion via onDrawLockLine / onClearLockLine.
// -------------------------------------------------

import { CollisionProjectile } from "./CollisionProjectile.js";

const IDLE_DURATION_MS_DEFAULT = 2000;
const LOCK_DURATION_MS_DEFAULT = 3000;

export class SniperShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        this.onAimStateChange = callbacks.onAimStateChange || (() => { });
        this.onAimUpdate = callbacks.onAimUpdate || (() => { });
        this.onClearLockLine = callbacks.onClearLockLine || (() => { });
        this.getMuzzlePosition = callbacks.getMuzzlePosition || ((from) => ({ x: from.x, y: from.y }));
        this.getIdleDurationMs = callbacks.getIdleDurationMs || (() => IDLE_DURATION_MS_DEFAULT);
        this.getLockDurationMs = callbacks.getLockDurationMs || (() => LOCK_DURATION_MS_DEFAULT);

        this.state = "idle";
        this.idleTimer = 0;
        this.lockTimer = 0;
        this.currentTarget = null;
        this.projectiles = [];
        this._destroyed = false;
    }

    pickClosestEnemy(sniperPosition) {
        const enemies = this.enemyManager.getEnemies();
        let closest = null;
        let closestDist = Infinity;
        for (const enemy of enemies) {
            if (!enemy?.spine || enemy.isDead || !enemy.isActive) continue;
            const dx = enemy.spine.x - sniperPosition.x;
            const dy = enemy.spine.y - sniperPosition.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < closestDist) {
                closestDist = d;
                closest = enemy;
            }
        }
        return closest;
    }

    isTargetValid(target) {
        return target && target.isActive && !target.isDead && target.spine;
    }

    fire(sniperPosition) {
        if (!this.currentTarget || !this.isTargetValid(this.currentTarget)) return;
        const tx = this.currentTarget.spine.x;
        const ty = this.currentTarget.spine.y;
        const facingRight = tx >= sniperPosition.x;
        const muzzle = this.getMuzzlePosition({ x: sniperPosition.x, y: sniperPosition.y }, facingRight);
        const directionAngle = Math.atan2(ty - muzzle.y, tx - muzzle.x);

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        const p = new CollisionProjectile(
            this.scene,
            muzzle.x,
            muzzle.y,
            directionAngle,
            this.enemyManager,
            { damage: 1000, speed: 1350, trail: { color: 0xffff00, pointLifetime: 3.5 } }
        );
        p.create();
        this.projectiles.push(p);
    }

    update(delta, sniperPosition, shootingEnabled) {
        if (this._destroyed) return;

        this.projectiles.forEach((proj) => {
            if (proj.isActive) proj.update(delta);
        });
        this.projectiles = this.projectiles.filter((p) => !p.shouldRemove());

        if (!shootingEnabled) return;

        if (this.state === "idle") {
            this.onClearLockLine();
            this.idleTimer += delta;
            if (this.idleTimer >= this.getIdleDurationMs()) {
                const target = this.pickClosestEnemy(sniperPosition);
                if (target) {
                    this.currentTarget = target;
                    this.state = "locking";
                    this.lockTimer = 0;
                    this.onAimStateChange(true);
                }
                this.idleTimer = 0;
            }
            return;
        }

        if (this.state === "locking") {
            if (!this.currentTarget || !this.isTargetValid(this.currentTarget)) {
                this.currentTarget = this.pickClosestEnemy(sniperPosition);
                this.lockTimer = 0;
                this.onClearLockLine();
                if (!this.currentTarget) {
                    this.onAimStateChange(false);
                    this.state = "idle";
                    this.idleTimer = 0;
                }
                return;
            }

            this.lockTimer += delta;

            const facingRight = this.currentTarget.spine.x >= sniperPosition.x;
            this.onAimUpdate(facingRight, { x: sniperPosition.x, y: sniperPosition.y }, { x: this.currentTarget.spine.x, y: this.currentTarget.spine.y });

            if (this.lockTimer >= this.getLockDurationMs()) {
                this.fire(sniperPosition);
                this.onAimStateChange(false);
                this.onClearLockLine();
                this.currentTarget = null;
                this.state = "idle";
                this.idleTimer = 0;
            }
        }
    }

    destroy() {
        this._destroyed = true;
        this.onClearLockLine();
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
        this.currentTarget = null;
    }
}
