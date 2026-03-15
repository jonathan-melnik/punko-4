// -------------------------------------------------
// ShotgunProjectile - Straight-moving shotgun pellet
// -------------------------------------------------

import { Projectile } from "./Projectile.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementStraight } from "../projectile-movement/ProjectileMovementStraight.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";

export class ShotgunProjectile extends Projectile {
    constructor(scene, startX, startY, targetEnemy) {
        super(scene, startX, startY, targetEnemy);

        this.movement = new ProjectileMovementStraight(this, { speed: 550, spriteAngleOffset: -Math.PI / 2 });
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

        this.trail = new ProjectileTrail({
            scene: this.scene,
            depth: WORLD_DEPTH.PROJECTILE_TRAIL_SHOTGUN,
            color: 0xfff8dc,
            tailWidth: 0,
            bodyWidth: 2,
            headWidth: 2.5,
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
