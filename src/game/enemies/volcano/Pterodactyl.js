// -------------------------------------------------
// Pterodactyl - Volcano flying enemy
// -------------------------------------------------

import { FlyingEnemy } from "../base/FlyingEnemy.js";

export class Pterodactyl extends FlyingEnemy {
    getSkeletonKey() {
        return "pterodactyl-creep-data";
    }

    getAtlasKey() {
        return "pterodactyl-creep-atlas";
    }

    getWhiteAtlasKey() {
        return "pterodactyl-creep-white-atlas";
    }
}

