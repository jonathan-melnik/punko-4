// -------------------------------------------------
// LifeSaver - Beach hat enemy
// -------------------------------------------------

import { HatEnemy } from "../base/HatEnemy.js";

export class LifeSaver extends HatEnemy {
    getSkeletonKey() {
        return "lifesaver-creep-data";
    }

    getAtlasKey() {
        return "lifesaver-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "lifesaver-creep-white-atlas";
    }

    getHatSkinName() {
        return "Hat";
    }

    getHatSlotNames() {
        // These will need to be updated based on actual slot names in the LifeSaver skeleton
        // For now, using placeholder names - should be updated when asset is available
        return [
            "LifeSaver Creep-lifesaverLifeSaverCreep",
            "LifeSaver Creep-lifesaverLifeSaverCreep2"
        ];
    }

    getHatFallAnimation() {
        // LifeSaver doesn't have a hat_fall animation, so use stun instead
        return "stun";
    }
}

