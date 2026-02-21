// -------------------------------------------------
// PigBuilder - Forest male zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class PigBuilder extends ZombieCreep {
    getGravestoneAnimationName() {
        return "spawn_front";
    }

    getSkeletonKey() {
        return "pigbuilder-creep-data";
    }

    getAtlasKey() {
        return "pigbuilder-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pigbuilder-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (forest enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}
