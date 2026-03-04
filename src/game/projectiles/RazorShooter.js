// -------------------------------------------------
// RazorShooter - Magic projectiles in volleys (1–4 shots with symmetric arcs).
// Picks up to volleyCount closest enemies; optional projectile origin (e.g. muzzle).
// -------------------------------------------------

import { MissileProjectile } from "./MissileProjectile.js";
import { versionsConfig } from "../../config/game-config.js";
import { screenUtils } from "../../utils/screen-utils.js";

const PROJECTILE_ANIMATION_DELAY_MS = 50;
const COOLDOWN_MS_DEFAULT = versionsConfig.values?.punko?.cooldowns?.normal || 1000;

export class RazorShooter {
    constructor(scene, enemyManager, callbacks = {}) {
        this.scene = scene;
        this.enemyManager = enemyManager;
        this.onRequestShoot = callbacks.onRequestShoot || (() => { });
        this.onProjectileHit = callbacks.onProjectileHit || (() => { });
        /** Optional. When set, projectiles spawn at this position instead of shooter position. */
        this.getProjectileOrigin = callbacks.getProjectileOrigin || null;
        /** Number of shots per volley (1–4). When getVolleyCount is not provided, uses volleyCount. */
        this.volleyCount = Math.max(1, Math.min(5, callbacks.volleyCount ?? 1));
        this.getVolleyCount = callbacks.getVolleyCount || (() => this.volleyCount);
        this.getCooldownMs = callbacks.getCooldownMs || (() => COOLDOWN_MS_DEFAULT);

        this.shootTimer = 0;
        this.firstShotPending = true;
        this.currentTargets = [];
        this.projectiles = [];
        this._destroyed = false;
    }

    setCurrentTargets(targets = []) {
        this.currentTargets = targets.filter((target) => this.isTargetValid(target));
        if (!this.enemyManager?.setShooterTargets) return;
        if (this.currentTargets.length === 0) {
            this.enemyManager.clearShooterTargets(this);
            return;
        }
        this.enemyManager.setShooterTargets(this, this.currentTargets);
    }

    isTargetValid(target) {
        if (!(target?.spine && !target.isDead && target.isActive)) return false;
        const xInsideScreen = target.spine.x > 0 && target.spine.x < screenUtils.getViewportRightInDesign();
        const yInsideScreen = target.spine.y > 100 && target.spine.y < screenUtils.getViewportBottomInDesign();
        return xInsideScreen && yInsideScreen;
    }

    /**
     * Try to shoot a volley at the closest enemies (one per shot).
     * @param {{ x: number, y: number }} shooterPosition
     * @returns {boolean} true if a shot was fired
     */
    tryShoot(shooterPosition) {
        const enemies = this.enemyManager.getEnemies();
        const valid = enemies.filter((enemy) => this.isTargetValid(enemy));
        if (valid.length === 0) {
            this.setCurrentTargets([]);
            return false;
        }

        const volleyCount = Math.max(1, Math.min(5, this.getVolleyCount()));
        let targets = [];
        if (this.enemyManager?.pickPreferredTargets) {
            targets = this.enemyManager.pickPreferredTargets(shooterPosition, valid, volleyCount, this, 0.75);
        } else {
            const byDistance = [...valid].sort((a, b) => {
                const da = Math.hypot(a.spine.x - shooterPosition.x, a.spine.y - shooterPosition.y);
                const db = Math.hypot(b.spine.x - shooterPosition.x, b.spine.y - shooterPosition.y);
                return da - db;
            });
            targets = byDistance.slice(0, volleyCount);
        }
        this.setCurrentTargets(targets);

        const firstTarget = targets[0];
        if (!firstTarget?.spine) {
            this.setCurrentTargets([]);
            return false;
        }

        const shotDx = firstTarget.spine.x - shooterPosition.x;
        const facingRight = shotDx >= 0;

        this.onRequestShoot({ facingRight, playAttackAnimation: true });

        setTimeout(() => {
            if (this._destroyed) return;
            this.createVolley(shooterPosition, facingRight, targets, volleyCount);
        }, PROJECTILE_ANIMATION_DELAY_MS);

        return true;
    }

    /**
     * @param {{ x: number, y: number }} shooterPosition
     * @param {boolean} facingRight
     * @param {object[]} targets - One target per volley shot
     * @param {number} volleyCount - Number of shots in this volley
     */
    createVolley(shooterPosition, facingRight, targets, volleyCount) {
        let startX, startY;
        if (this.getProjectileOrigin) {
            const origin = this.getProjectileOrigin(shooterPosition, facingRight);
            startX = origin.x;
            startY = origin.y;
        } else {
            startX = shooterPosition.x;
            startY = shooterPosition.y;
        }

        const arcLaterals = this.getSymmetricArcLaterals(volleyCount);
        const shotCount = Math.min(arcLaterals.length, targets.length);
        for (let i = 0; i < shotCount; i++) {
            const target = targets[i];
            if (!this.isTargetValid(target)) continue;
            const projectile = new MissileProjectile(this.scene, startX, startY, target, {
                arcLateral: arcLaterals[i],
                arcLateralRandomness: 0,
                onHit: ({ x, y }) => this.onProjectileHit({ x, y, target }),
            });
            projectile.create();
            this.projectiles.push(projectile);
        }
    }

    /**
     * Symmetric arc lateral offsets (pixels) for 1–4 shots.
     * @param {number} count
     * @returns {number[]}
     */
    getSymmetricArcLaterals(count) {
        switch (count) {
            case 1:
                return [0];
            case 2:
                return [-35, 35];
            case 3:
                return [-40, 0, 40];
            case 4:
                return [-45, -15, 15, 45];
            case 5:
                return [-45, -20, 0, 20, 45];
            default:
                return [0];
        }
    }

    /**
     * @param {number} delta - Time delta in milliseconds
     * @param {{ x: number, y: number }} shooterPosition
     * @param {boolean} shootingEnabled
     */
    update(delta, shooterPosition, shootingEnabled) {
        if (shootingEnabled) {
            const enemies = this.enemyManager.getEnemies();
            if (enemies.length > 0) {
                if (this.firstShotPending) {
                    const fired = this.tryShoot(shooterPosition);
                    if (fired) {
                        this.firstShotPending = false;
                        this.shootTimer = 0;
                    }
                } else {
                    this.shootTimer += delta;
                    if (this.shootTimer >= this.getCooldownMs()) {
                        this.tryShoot(shooterPosition);
                        this.shootTimer = 0;
                    }
                }
            } else {
                this.setCurrentTargets([]);
                this.shootTimer = 0;
            }
        } else {
            this.setCurrentTargets([]);
        }

        this.projectiles.forEach((p) => {
            if (p.isActive) p.update(delta);
        });
        this.projectiles = this.projectiles.filter((p) => !p.shouldRemove());
    }

    destroy() {
        this._destroyed = true;
        this.enemyManager.clearShooterTargets(this);
        this.projectiles.forEach((p) => p.destroy());
        this.projectiles = [];
        this.currentTargets = [];
    }
}
