// -------------------------------------------------
// ButcherZombieBoss - Graveyard boss enemy
// -------------------------------------------------

import { BossEnemy } from "../base/BossEnemy.js";
import { EnemyIds } from "../../../config/enums.js";

export class ButcherZombieBoss extends BossEnemy {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.boss;
    }

    getSkeletonKey() {
        return "butcher-zombie-boss-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }

    getWhiteAtlasKey() {
        return "butcher-zombie-boss-white-atlas";
    }

    getSkinName() {
        return "graveyard";
    }
}
