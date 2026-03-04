// -------------------------------------------------
// MissileProjectile - Homing missile projectile
// -------------------------------------------------

import { Projectile } from "./Projectile.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementHomingMissile } from "../projectile-movement/ProjectileMovementHomingMissile.js";

export class MissileProjectile extends Projectile {
    constructor(scene, startX, startY, targetEnemy, options = {}) {
        super(scene, startX, startY, targetEnemy);
        this.onHitCallback = options.onHit || null;

        const arcLateral = options.arcLateral ?? 0;
        const initialHeadingOffsetRad = options.initialHeadingOffsetRad ?? this.getHeadingOffsetFromArcLateral(arcLateral);
        this.movement = new ProjectileMovementHomingMissile(this, {
            speed: options.speed ?? 300,
            turnRate: options.turnRate ?? 3,
            homingDelayMs: options.homingDelayMs ?? 300,
            maxLifetimeMs: options.maxLifetimeMs ?? 5000,
            initialHeadingOffsetRad,
            spriteAngleOffset: options.spriteAngleOffset ?? Math.PI / 2,
            speedRampStartPct: options.speedRampStartPct ?? 0.5,
            speedRampDurationMs: options.speedRampDurationMs ?? 2500,
        });
        this.damage = options.damage || 1000;
    }

    onTargetHit(hitX, hitY) {
        if (!this.onHitCallback) return;
        this.onHitCallback({ x: hitX, y: hitY, targetEnemy: this.targetEnemy });
    }

    getHeadingOffsetFromArcLateral(arcLateral) {
        const maxArcLateral = 45;
        const maxOffsetRad = 0.35;
        const normalized = Math.max(-1, Math.min(1, arcLateral / maxArcLateral));
        return normalized * maxOffsetRad;
    }

    create() {
        this.sprite = this.scene.imageManager.addImageWithConfig({
            assetKey: "missile",
            x: this.startX,
            y: this.startY,
            origin: { x: 0.5, y: 0.5 },
            depth: 1,
            scale: 0.3,
        });

        this.trail = new ProjectileTrail({
            scene: this.scene,
            depth: 1.5,
            color: 0xff080c,
        });

        this.movement.setup();
    }

    getHitCheckTargetPosition() {
        if (this.targetEnemy?.spine) {
            return {
                x: this.targetEnemy.spine.x,
                y: this.targetEnemy.spine.y,
            };
        }
        return null;
    }
}
