// -------------------------------------------------
// GoblinJogging - City female zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class GoblinJogging extends ZombieCreep {
    getGravestoneAnimationName() {
        return "spawn_front";
    }

    getSkeletonKey() {
        return "goblinjogging-creep-data";
    }

    getAtlasKey() {
        return "goblinjogging-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "goblinjogging-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (city enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

