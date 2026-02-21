// -------------------------------------------------
// PigFighter - Forest female zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class PigFighter extends ZombieCreep {
    getGravestoneAnimationName() {
        return "appearance_front";
    }

    getSkeletonKey() {
        return "pigfighter-creep-data";
    }

    getAtlasKey() {
        return "pigfighter-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pigfighter-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (forest enemies don't have appearance_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}
