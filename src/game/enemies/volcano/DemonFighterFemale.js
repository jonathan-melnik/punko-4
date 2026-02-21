// -------------------------------------------------
// DemonFighterFemale - Volcano female zombie creep
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class DemonFighterFemale extends ZombieCreep {
    getGravestoneAnimationName() {
        return "appearance_front";
    }

    getSkeletonKey() {
        return "demonfighter-female-creep-data";
    }

    getAtlasKey() {
        return "demonfighter-female-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "demonfighter-female-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (volcano enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

