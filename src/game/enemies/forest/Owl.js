// -------------------------------------------------
// Owl - Forest flying enemy
// -------------------------------------------------

import { FlyingEnemy } from "../base/FlyingEnemy.js";

export class Owl extends FlyingEnemy {
    getSkeletonKey() {
        return "owl-creep-data";
    }

    getAtlasKey() {
        return "owl-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "owl-creep-white-atlas";
    }
}

