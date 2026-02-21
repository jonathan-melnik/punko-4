// -------------------------------------------------
// Pigeon - City flying enemy
// -------------------------------------------------

import { FlyingEnemy } from "../base/FlyingEnemy.js";

export class Pigeon extends FlyingEnemy {
    getSkeletonKey() {
        return "pigeon-creep-data";
    }

    getAtlasKey() {
        return "pigeon-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pigeon-creep-white-atlas";
    }
}

