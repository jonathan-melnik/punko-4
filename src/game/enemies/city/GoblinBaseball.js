// -------------------------------------------------
// GoblinBaseball - City male zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class GoblinBaseball extends ZombieCreep {
    getGravestoneAnimationName() {
        return "spawn_front";
    }

    getSkeletonKey() {
        return "goblinbaseball-creep-data";
    }

    getAtlasKey() {
        return "goblinbaseball-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "goblinbaseball-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (city enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

