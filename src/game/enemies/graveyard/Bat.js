// -------------------------------------------------
// Bat - Graveyard flying enemy
// -------------------------------------------------

import { FlyingEnemy } from "../base/FlyingEnemy.js";
import { EnemyIds } from "../../../config/enums.js";
export class Bat extends FlyingEnemy {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.zombieBat;
    }

    getSkeletonKey() {
        return "bat-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }

    getWhiteAtlasKey() {
        return "bat-white-atlas";
    }
}
