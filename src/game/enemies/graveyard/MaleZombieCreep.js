// -------------------------------------------------
// MaleZombieCreep - Graveyard male zombie creep
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";
import { EnemyIds } from "../../../config/enums.js";

export class MaleZombieCreep extends ZombieCreep {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.zombieMale;
    }

    getEnemySymbol() {
        return "M";
    }

    getSkeletonKey() {
        return "male-zombie-creep-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }
}
