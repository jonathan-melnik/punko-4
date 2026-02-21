// -------------------------------------------------
// Pelikan - Beach flying enemy
// -------------------------------------------------

import { FlyingEnemy } from "../base/FlyingEnemy.js";

export class Pelikan extends FlyingEnemy {
    getSkeletonKey() {
        return "pelikan-creep-data";
    }

    getAtlasKey() {
        return "pelikan-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pelikan-creep-white-atlas";
    }
}

