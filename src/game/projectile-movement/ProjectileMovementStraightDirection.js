// -------------------------------------------------
// ProjectileMovementStraightDirection - Fixed direction (no target), constant speed
// Used by collision projectiles. No dependency on targetEnemy.
// -------------------------------------------------

import { ProjectileMovement } from "./ProjectileMovement.js";
import { screenUtils } from "../../utils/screen-utils.js";

export class ProjectileMovementStraightDirection extends ProjectileMovement {
    constructor(projectile, config = {}) {
        super(projectile);
        this.speed = config.speed != null ? config.speed : 450;
        /** Direction in radians (0 = right, Math.PI = left). Can override with directionX/directionY. */
        this.directionAngle = config.directionAngle;
        this.directionX = config.directionX;
        this.directionY = config.directionY;
        /** Radians added to computed rotation for sprite. */
        this.spriteAngleOffset = config.spriteAngleOffset != null ? config.spriteAngleOffset : -Math.PI / 2;
        this.maxDistance = config.maxDistance != null ? config.maxDistance : screenUtils.getDesignHeight();
        this.traveledDistance = 0;
        this._complete = false;
    }

    setup() {
        const p = this.projectile;
        if (this.directionX != null && this.directionY != null) {
            const len = Math.sqrt(this.directionX * this.directionX + this.directionY * this.directionY);
            this.directionX = len > 0 ? this.directionX / len : 1;
            this.directionY = len > 0 ? this.directionY / len : 0;
        } else {
            const angle = this.directionAngle != null ? this.directionAngle : 0;
            this.directionX = Math.cos(angle);
            this.directionY = Math.sin(angle);
        }
        if (p.sprite) {
            const rotation = Math.atan2(this.directionY, this.directionX) + this.spriteAngleOffset;
            p.sprite.setRotation(rotation);
        }
    }

    update(delta) {
        if (this._complete) return;

        const p = this.projectile;
        const deltaSeconds = delta / 1000;
        const moveDistance = this.speed * deltaSeconds;
        this.traveledDistance += moveDistance;

        if (this.traveledDistance >= this.maxDistance) {
            this.traveledDistance = this.maxDistance;
            this._complete = true;
        }

        p.x = p.startX + this.directionX * this.traveledDistance;
        p.y = p.startY + this.directionY * this.traveledDistance;
        p.syncSpritePosition();
    }

    isComplete() {
        return this._complete;
    }
}
