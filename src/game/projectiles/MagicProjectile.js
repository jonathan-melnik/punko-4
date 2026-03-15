// -------------------------------------------------
// MagicProjectile - Arc-moving magic shot (default weapon)
// -------------------------------------------------

import { Projectile } from "./Projectile.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementArc } from "../projectile-movement/ProjectileMovementArc.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

export class MagicProjectile extends Projectile {
    constructor(scene, startX, startY, targetEnemy) {
        super(scene, startX, startY, targetEnemy);

        this.movement = new ProjectileMovementArc(this, {
            arcHeight: 1,
            arcHeightRandomness: 0.5,
            arcLateral: 0,
            arcLateralRandomness: 30,
            isFixedArcLateral: true,
            durationMin: 200,
            durationMax: 1000,
            fixedXTargetPosition: false,
            arcEasing: "Quad.easeOut",
        });
    }

    create() {
        this.sprite = this.scene.imageManager.addImageWithConfig({
            assetKey: "shot",
            x: this.startX,
            y: this.startY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PROJECTILE,
            scale: 0.18,
        });

        this.trail = new ProjectileTrail({
            scene: this.scene,
            depth: WORLD_DEPTH.PROJECTILE_TRAIL_MAGIC,
            color: 0xe15fb2,
        });

        this.movement.setup();
    }

    getHitCheckTargetPosition() {
        return this.movement?.endPos ?? null;
    }
}
