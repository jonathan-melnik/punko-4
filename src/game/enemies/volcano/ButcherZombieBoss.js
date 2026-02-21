// -------------------------------------------------
// ButcherZombieBoss - Volcano boss enemy
// -------------------------------------------------

import { BossEnemy } from "../base/BossEnemy.js";

export class ButcherZombieBoss extends BossEnemy {
    getSkeletonKey() {
        return "butcher-zombie-boss-data";
    }

    getAtlasKey() {
        return "butcher-zombie-boss-atlas";
    }

    getWhiteAtlasKey() {
        return "butcher-zombie-boss-white-atlas";
    }

    getSkinName() {
        return "volcano";
    }
}

