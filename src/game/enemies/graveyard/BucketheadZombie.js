// -------------------------------------------------
// BucketheadZombie - Graveyard hat enemy
// -------------------------------------------------

import { HatEnemy } from "../base/HatEnemy.js";
import { EnemyIds } from "../../../config/enums.js";

export class BucketheadZombie extends HatEnemy {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.zombieBuckethead;
    }

    getSkeletonKey() {
        return "buckethead-zombie-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }

    getHatSkinName() {
        return "Hat";
    }

    getHatSlotNames() {
        return ["Buckethead Zombie-bucketBucketheadZombie", "Buckethead Zombie-bucketBucketheadZombie2"];
    }
}
