// -------------------------------------------------
// TritonBomber - Beach male zombie creep equivalent
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";

export class TritonBomber extends ZombieCreep {
    getGravestoneAnimationName() {
        return "spawn_front";
    }

    getSkeletonKey() {
        return "tritonbomber-creep-data";
    }

    getAtlasKey() {
        return "tritonbomber-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "tritonbomber-creep-white-atlas";
    }

    // Override to use tween animation instead of spine animation (beach enemies don't have spawn_front animation)
    playSpawnAnimation() {
        this.playTweenSpawnAnimation(true); // Pass true to play walk animation after spawn
    }
}

