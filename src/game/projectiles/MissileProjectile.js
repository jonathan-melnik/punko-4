// -------------------------------------------------
// MissileProjectile - Arc-moving magic shot (default weapon)
// -------------------------------------------------

import { Projectile } from "./Projectile.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementArc } from "../projectile-movement/ProjectileMovementArc.js";

export class MissileProjectile extends Projectile {
    constructor(scene, startX, startY, targetEnemy, options = {}) {
        super(scene, startX, startY, targetEnemy);

        this.movement = new ProjectileMovementArc(this, {
            arcHeight: options.arcHeight ?? 1,
            arcHeightRandomness: options.arcHeightRandomness ?? 0.5,
            arcLateral: options.arcLateral ?? 0,
            arcLateralRandomness: options.arcLateralRandomness ?? 30,
            isFixedArcLateral: true,
            durationMin: 200,
            durationMax: 1000,
            fixedXTargetPosition: false,
            arcEasing: "Quad.easeOut",
        });
        this.damage = options.damage || 1000;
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
        return this.movement?.endPos ?? null;
    }
}
