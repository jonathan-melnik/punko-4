// -------------------------------------------------
// DemonFighterMale - Volcano male zombie creep
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class DemonFighterMale extends ZombieCreep {
    getGravestoneAnimationName() {
        return "spawn_front";
    }

    getSkeletonKey() {
        return "demonfighter-male-creep-data";
    }

    getAtlasKey() {
        return "demonfighter-male-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "demonfighter-male-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (volcano enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

