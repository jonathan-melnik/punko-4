// -------------------------------------------------
// AlienChainShooter - Alien-only lock flow with chain targets.
// Idle -> lock 3s -> kill all locked targets simultaneously.
// If any locked target is lost, lock resets and reacquires targets.
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";

const IDLE_DURATION_MS_DEFAULT = 2000;
const LOCK_DURATION_MS_DEFAULT = 3000;

export class AlienChainShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        this.onAimStateChange = callbacks.onAimStateChange || (() => { });
        this.onAimUpdate = callbacks.onAimUpdate || (() => { });
        this.onClearLockLine = callbacks.onClearLockLine || (() => { });
        this.onLockingTargetsUpdate = callbacks.onLockingTargetsUpdate || (() => { });
        this.getIdleDurationMs = callbacks.getIdleDurationMs || (() => IDLE_DURATION_MS_DEFAULT);
        this.getLockDurationMs = callbacks.getLockDurationMs || (() => LOCK_DURATION_MS_DEFAULT);
        this.getExtraTargetCount = callbacks.getExtraTargetCount || (() => 0);

        this.state = "idle";
        this.idleTimer = 0;
        this.lockTimer = 0;
        this.primaryTarget = null;
        this.extraTargets = [];
        this._destroyed = false;
    }

    clearCurrentLock() {
        this.onAimStateChange(false);
        this.onClearLockLine();
        this.onLockingTargetsUpdate([]);
        this.primaryTarget = null;
        this.extraTargets = [];
        this.lockTimer = 0;
        this.enemyManager.clearShooterTargets(this);
    }

    restartLockImmediately(shooterPosition) {
        const isActivelyLockingTarget = this.state === "locking" && (this.primaryTarget || this.extraTargets.length > 0);
        if (!isActivelyLockingTarget || this._destroyed) {
            return false;
        }

        this.clearCurrentLock();
        const hasTargets = this.acquireTargetSet(shooterPosition);
        if (hasTargets) {
            this.state = "locking";
            this.lockTimer = 0;
            this.idleTimer = 0;
            this.onAimStateChange(true);
            return true;
        }

        this.state = "idle";
        this.idleTimer = 0;
        return true;
    }

    syncTargetReservation() {
        if (!this.enemyManager?.setShooterTargets) return;
        const targets = [this.primaryTarget, ...this.extraTargets].filter((target) => this.isTargetValid(target));
        if (targets.length === 0) {
            this.enemyManager.clearShooterTargets(this);
            return;
        }
        this.enemyManager.setShooterTargets(this, targets);
    }

    getValidEnemies() {
        const enemies = this.enemyManager.getEnemies();
        return enemies.filter((enemy) => this.isTargetValid(enemy));
    }

    pickClosestEnemy(originPosition, excluded = new Set()) {
        const valid = this.getValidEnemies().filter((enemy) => !excluded.has(enemy));
        if (valid.length === 0) return null;
        if (this.enemyManager?.pickPreferredTarget) {
            return this.enemyManager.pickPreferredTarget(originPosition, valid, this, 0.75);
        }

        let closest = null;
        let closestDist = Infinity;
        for (const enemy of valid) {
            const dx = enemy.spine.x - originPosition.x;
            const dy = enemy.spine.y - originPosition.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < closestDist) {
                closestDist = d;
                closest = enemy;
            }
        }
        return closest;
    }

    pickClosestEnemies(originPosition, count, excluded = new Set()) {
        if (count <= 0) return [];
        const valid = this.getValidEnemies().filter((enemy) => !excluded.has(enemy));
        if (valid.length === 0) return [];
        if (this.enemyManager?.pickPreferredTargets) {
            return this.enemyManager.pickPreferredTargets(originPosition, valid, count, this, 0.75, excluded);
        }
        return valid
            .sort((a, b) => {
                const da = Math.hypot(a.spine.x - originPosition.x, a.spine.y - originPosition.y);
                const db = Math.hypot(b.spine.x - originPosition.x, b.spine.y - originPosition.y);
                return da - db;
            })
            .slice(0, count);
    }

    isTargetValid(target) {
        const xInsideScreen = target.spine.x > 0 && target.spine.x < screenUtils.getViewportRightInDesign();
        const yInsideScreen = target.spine.y > 100 && target.spine.y < screenUtils.getViewportBottomInDesign();
        if (!xInsideScreen || !yInsideScreen) return false;
        return target && target.isActive && !target.isDead && target.spine;
    }

    hasInvalidLockedTarget() {
        if (!this.isTargetValid(this.primaryTarget)) return true;
        for (const target of this.extraTargets) {
            if (!this.isTargetValid(target)) return true;
        }
        return false;
    }

    acquireTargetSet(shooterPosition) {
        const primary = this.pickClosestEnemy(shooterPosition);
        if (!primary) {
            this.primaryTarget = null;
            this.extraTargets = [];
            this.enemyManager.clearShooterTargets(this);
            return false;
        }

        const extraTargetCount = Math.max(0, this.getExtraTargetCount());
        const excluded = new Set([primary]);
        const extras = this.pickClosestEnemies(
            { x: primary.spine.x, y: primary.spine.y },
            extraTargetCount,
            excluded
        );

        this.primaryTarget = primary;
        this.extraTargets = extras;
        this.syncTargetReservation();
        return true;
    }

    resetOrExitLock(shooterPosition) {
        this.lockTimer = 0;
        this.onClearLockLine();
        this.onLockingTargetsUpdate([]);
        const hasTargets = this.acquireTargetSet(shooterPosition);
        if (!hasTargets) {
            this.state = "idle";
            this.idleTimer = 0;
            this.onAimStateChange(false);
            this.enemyManager.clearShooterTargets(this);
        }
    }

    killLockedTargets() {
        const allTargets = [this.primaryTarget, ...this.extraTargets];
        for (const target of allTargets) {
            if (!this.isTargetValid(target)) continue;
            const lethalDamage = Math.max(1, target.health || 1);
            target.onHit(lethalDamage);
        }
    }

    update(delta, shooterPosition, shootingEnabled) {
        if (this._destroyed) return;
        if (!shootingEnabled) {
            this.enemyManager.clearShooterTargets(this);
            this.onLockingTargetsUpdate([]);
            return;
        }

        if (this.state === "idle") {
            this.onClearLockLine();
            this.onLockingTargetsUpdate([]);
            this.idleTimer += delta;
            if (this.idleTimer >= this.getIdleDurationMs()) {
                const hasTargets = this.acquireTargetSet(shooterPosition);
                if (hasTargets) {
                    this.state = "locking";
                    this.lockTimer = 0;
                    this.onAimStateChange(true);
                }
                this.idleTimer = 0;
            }
            return;
        }

        if (this.state !== "locking") return;

        if (this.hasInvalidLockedTarget()) {
            this.resetOrExitLock(shooterPosition);
            return;
        }

        this.lockTimer += delta;

        const facingRight = this.primaryTarget.spine.x >= shooterPosition.x;
        this.onAimUpdate({
            facingRight,
            from: { x: shooterPosition.x, y: shooterPosition.y },
            primary: { x: this.primaryTarget.spine.x, y: this.primaryTarget.spine.y },
            extras: this.extraTargets.map((target) => ({ x: target.spine.x, y: target.spine.y })),
        });
        this.onLockingTargetsUpdate([this.primaryTarget, ...this.extraTargets]);

        if (this.lockTimer < this.getLockDurationMs()) return;

        this.onRequestShoot({ facingRight, playAttackAnimation: true });
        this.killLockedTargets();
        this.onAimStateChange(false);
        this.onClearLockLine();
        this.onLockingTargetsUpdate([]);
        this.primaryTarget = null;
        this.extraTargets = [];
        this.enemyManager.clearShooterTargets(this);
        this.state = "idle";
        this.idleTimer = 0;
        this.lockTimer = 0;
    }

    destroy() {
        this._destroyed = true;
        this.clearCurrentLock();
    }
}
