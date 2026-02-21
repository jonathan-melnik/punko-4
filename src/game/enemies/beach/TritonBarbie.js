// -------------------------------------------------
// TritonBarbie - Beach female zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class TritonBarbie extends ZombieCreep {
    getGravestoneAnimationName() {
        return "appearance_front";
    }

    getSkeletonKey() {
        return "tritonbarbie-creep-data";
    }

    getAtlasKey() {
        return "tritonbarbie-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "tritonbarbie-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (beach enemies don't have appearance_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

