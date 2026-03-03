// -------------------------------------------------
// SniperShooter - Lock-in flow: idle 2s → lock 3s (red line) → piercing shot → idle.
// If target dies during lock, pick new target and reset 3s timer.
// Line is drawn by the Sniper companion via onDrawLockLine / onClearLockLine.
// -------------------------------------------------

import { CollisionProjectile } from "./CollisionProjectile.js";
import { screenUtils } from "../../utils/screen-utils.js";

const IDLE_DURATION_MS_DEFAULT = 500;
const LOCK_DURATION_MS_DEFAULT = 500;
const SHOT_COUNT_DEFAULT = 1;
const DEBUG_SNIPER_SHOOTER_LOGS = true;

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
        this.getShotCount = callbacks.getShotCount || (() => SHOT_COUNT_DEFAULT);

        this.state = "idle";
        this.idleTimer = 0;
        this.lockTimer = 0;
        this.currentTarget = null;
        this.projectiles = [];
        this._destroyed = false;
        this._wasShootingEnabled = false;
        this._shootingEnabledSinceMs = null;
    }

    reserveCurrentTarget() {
        if (!this.enemyManager?.setShooterTargets) return;
        if (this.currentTarget && this.isTargetValid(this.currentTarget)) {
            this.enemyManager.setShooterTargets(this, [this.currentTarget]);
        } else {
            this.enemyManager.clearShooterTargets(this);
        }
    }

    pickClosestEnemy(sniperPosition) {
        const enemies = this.enemyManager.getEnemies();
        const valid = enemies.filter((enemy) => {
            if (!(enemy?.spine && !enemy.isDead && enemy.isActive)) return false;
            const targetValid = this.isTargetValid(enemy);
            return targetValid;
        });
        if (valid.length === 0) return null;
        if (this.enemyManager?.pickPreferredTarget) {
            return this.enemyManager.pickPreferredTarget(sniperPosition, valid, this, 0.75);
        }

        let closest = null;
        let closestDist = Infinity;
        for (const enemy of valid) {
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
        const xInsideScreen = target.spine.x > 0 && target.spine.x < screenUtils.getViewportRightInDesign();
        const yInsideScreen = target.spine.y > 100 && target.spine.y < screenUtils.getViewportBottomInDesign();
        if (!xInsideScreen || !yInsideScreen) return false;
        return target && target.isActive && !target.isDead && target.spine;
    }

    fire(sniperPosition) {
        if (!this.currentTarget || !this.isTargetValid(this.currentTarget)) {
            return;
        }
        const tx = this.currentTarget.spine.x;
        const ty = this.currentTarget.spine.y;
        const facingRight = tx >= sniperPosition.x;
        const muzzle = this.getMuzzlePosition({ x: sniperPosition.x, y: sniperPosition.y }, facingRight);
        const directionAngle = Math.atan2(ty - muzzle.y, tx - muzzle.x);
        const shotCount = this.getValidShotCount(this.getShotCount());
        const angleOffsetsDeg = this.getSymmetricAngleOffsetsDeg(shotCount);

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        for (const offsetDeg of angleOffsetsDeg) {
            const p = new CollisionProjectile(
                this.scene,
                muzzle.x,
                muzzle.y,
                directionAngle + this.degToRad(offsetDeg),
                this.enemyManager,
                { damage: 1000, speed: 1350, trail: { color: 0xffff00, pointLifetime: 3.5 } }
            );
            p.create();
            this.projectiles.push(p);
        }
    }

    getValidShotCount(count) {
        const parsed = Number.isFinite(count) ? Math.round(count) : SHOT_COUNT_DEFAULT;
        if (parsed === 1 || parsed === 3 || parsed === 5) return parsed;
        return SHOT_COUNT_DEFAULT;
    }

    getSymmetricAngleOffsetsDeg(count) {
        switch (count) {
            case 3:
                return [-15, 0, 15];
            case 5:
                return [-30, -15, 0, 15, 30];
            case 1:
            default:
                return [0];
        }
    }

    degToRad(degrees) {
        return (degrees * Math.PI) / 180;
    }

    update(delta, sniperPosition, shootingEnabled) {
        if (this._destroyed) return;

        if (shootingEnabled && !this._wasShootingEnabled) {
            this._shootingEnabledSinceMs = this.scene?.time?.now ?? null;
        } else if (!shootingEnabled && this._wasShootingEnabled) {
            this._shootingEnabledSinceMs = null;
        }
        this._wasShootingEnabled = shootingEnabled;

        this.projectiles.forEach((proj) => {
            if (proj.isActive) proj.update(delta);
        });
        this.projectiles = this.projectiles.filter((p) => !p.shouldRemove());

        if (!shootingEnabled) {
            this.enemyManager.clearShooterTargets(this);
            return;
        }

        if (this.state === "idle") {
            this.onClearLockLine();
            this.idleTimer += delta;
            if (this.idleTimer >= this.getIdleDurationMs()) {
                const target = this.pickClosestEnemy(sniperPosition);
                if (target) {
                    this.currentTarget = target;
                    this.reserveCurrentTarget();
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
                    this.enemyManager.clearShooterTargets(this);
                    this.state = "idle";
                    this.idleTimer = 0;
                } else {
                    this.reserveCurrentTarget();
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
                this.enemyManager.clearShooterTargets(this);
                this.state = "idle";
                this.idleTimer = 0;
            }
        }
    }

    destroy() {
        this._destroyed = true;
        this.enemyManager.clearShooterTargets(this);
        this.onClearLockLine();
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
        this.currentTarget = null;
    }
}
