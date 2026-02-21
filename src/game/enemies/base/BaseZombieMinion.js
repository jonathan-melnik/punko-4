// -------------------------------------------------
// BaseZombieMinion - Base class for all zombie minion enemies with common walking behavior
// -------------------------------------------------

import { BaseZombie } from "./BaseZombie.js";

export class BaseZombieMinion extends BaseZombie {
    constructor(scene, x, y, depth = 0) {
        super(scene, x, y, depth);
    }

    // Uses spine animation instead of tween for gravestone spawn
    playSpawnAnimation() {
        if (!this.sprite || !this.isActive) {
            return;
        }

        const gravestoneEnabled = this.scene.enemyManager && this.scene.enemyManager.gravestoneSpawnEnabled;

        if (!gravestoneEnabled) {
            this.canWalk = true;
            this.playAnimation("walk", true);
            return;
        }

        this.canWalk = false;

        if (this.sprite && this.sprite.animationState) {
            const trackEntry = this.sprite.animationState.setAnimation(0, this.getGravestoneAnimationName(), false);
            this.applyFlip(this.isFlipped);

            if (trackEntry) {
                trackEntry.listener = {
                    complete: () => {
                        if (this.isActive && !this.isDying()) {
                            this.canWalk = true;
                            this.playAnimation("walk", true);
                            this.flipNextUpdate = 2;
                        }
                    },
                };
            }
        }
    }
}
