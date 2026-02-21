// -------------------------------------------------
// TyrannosaurusElite - Volcano hat enemy
// -------------------------------------------------

import { HatEnemy } from "../base/HatEnemy.js";

export class TyrannosaurusElite extends HatEnemy {
    getSkeletonKey() {
        return "tyrannosaurus-elite-data";
    }

    getAtlasKey() {
        return "tyrannosaurus-elite-atlas";
    }

    getWhiteAtlasKey() {
        return "tyrannosaurus-elite-white-atlas";
    }

    getHatSkinName() {
        return "Hat";
    }

    getHatSlotNames() {
        // These will need to be updated based on actual slot names in the Tyrannosaurus Elite skeleton
        // For now, using placeholder names - should be updated when actual slot names are confirmed
        return [
            "Tyrannosaurus Elite-hatTyrannosaurusElite",
            "Tyrannosaurus Elite-hatTyrannosaurusElite2"
        ];
    }

    getHatFallAnimation() {
        // Tyrannosaurus Elite doesn't have a hat_fall animation, so use stun instead
        return "stun";
    }
}

