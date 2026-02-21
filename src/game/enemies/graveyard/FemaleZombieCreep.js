// -------------------------------------------------
// FemaleZombieCreep - Graveyard female zombie creep
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";
import { EnemyIds } from "../../../config/enums.js";
export class FemaleZombieCreep extends ZombieCreep {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.zombieFemale;
    }

    getGravestoneAnimationName() {
        return "appearance_front";
    }

    getSkeletonKey() {
        return "female-zombie-creep-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }

    getWhiteAtlasKey() {
        return "female-zombie-creep-white-atlas";
    }
}
