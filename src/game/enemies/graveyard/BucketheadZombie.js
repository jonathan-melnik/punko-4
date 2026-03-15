// -------------------------------------------------
// BucketheadZombie - Graveyard hat enemy
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";
import { EnemyIds } from "../../../config/enums.js";

export class BucketheadZombie extends ZombieCreep {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.zombieBuckethead;
    }

    getEnemySymbol() {
        return "B";
    }

    getSkeletonKey() {
        return "buckethead-zombie-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }
}
