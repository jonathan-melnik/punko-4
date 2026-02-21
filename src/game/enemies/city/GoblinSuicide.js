// -------------------------------------------------
// GoblinSuicide - City hat enemy
// -------------------------------------------------

import { HatEnemy } from "../base/HatEnemy.js";

export class GoblinSuicide extends HatEnemy {
    getSkeletonKey() {
        return "goblin-suicide-data";
    }

    getAtlasKey() {
        return "goblin-suicide-atlas";
    }

    getWhiteAtlasKey() {
        return "goblin-suicide-white-atlas";
    }

    getHatSkinName() {
        return "Hat";
    }

    getHatSlotNames() {
        return [
            "GoblinSuicide-bombGoblinSuicide",
            "GoblinSuicide-bombGoblinSuicide2"
        ];
    }

    getHatFallAnimation() {
        // GoblinSuicide doesn't have a hat_fall animation, so use stun instead
        return "stun";
    }
}

