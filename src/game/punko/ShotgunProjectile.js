// -------------------------------------------------
// ShotgunProjectile - Straight-moving shotgun pellet
// -------------------------------------------------

import { Projectile } from "./Projectile.js";
import { ProjectileTrail } from "../fx/ProjectileTrail.js";
import { ProjectileMovementStraight } from "../projectile-movement/ProjectileMovementStraight.js";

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
            depth: 1,
            scale: 0.4,
        });

        this.trail = new ProjectileTrail({
            scene: this.scene,
            depth: 0.9,
            color: 0xfff8dc,
            tailWidth: 0,
            bodyWidth: 2,
            headWidth: 2.5,
        });

        this.movement.setup();
    }

    getHitCheckTargetPosition() {
        if (this.targetEnemy?.sprite) {
            return {
                x: this.targetEnemy.sprite.x,
                y: this.targetEnemy.sprite.y,
            };
        }
        return null;
    }
}
