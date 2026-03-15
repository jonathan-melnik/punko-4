// -------------------------------------------------
// ButcherZombieBoss - Graveyard boss enemy
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";
import { EnemyIds } from "../../../config/enums.js";

export class ButcherZombieBoss extends ZombieCreep {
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
}
