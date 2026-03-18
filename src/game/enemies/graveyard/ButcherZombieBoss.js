// -------------------------------------------------
// ButcherZombieBoss - Graveyard boss enemy
// -------------------------------------------------

import { ZombieCreep } from "../base/ZombieCreep.js";
import { EnemyIds } from "../../../config/enums.js";
import { soundManager } from "../../../managers/sound-manager.js";

const HIT_SOUND_KEYS = ["sfx/zombie-boss-1", "sfx/zombie-boss-2"];
const DEATH_SOUND_KEY = "sfx/zombie-boss-4";
const SPAWN_GRACE_MS = 3000;
const HIT_SOUND_COOLDOWN_MS = 5000;

export class ButcherZombieBoss extends ZombieCreep {
    constructor(scene, x, y) {
        super(scene, x, y);
        this.id = EnemyIds.boss;
        this.damagePerHit = 5;

        soundManager.playSoundDelayed("sfx/zombie-boss-3", 200, { volume: 1 });
    }

    create() {
        super.create();
        this.spawnTime = this.scene.time.now;
        this.lastHitSoundTime = 0;
        this.nextHitSoundIndex = 0;
    }

    onHit(damage) {
        const result = super.onHit(damage);

        if (!this.scene || this.isDying()) {
            return result;
        }

        const now = this.scene.time.now;
        if (now - this.spawnTime < SPAWN_GRACE_MS) {
            return result;
        }
        if (this.lastHitSoundTime && now - this.lastHitSoundTime < HIT_SOUND_COOLDOWN_MS) {
            return result;
        }

        this.lastHitSoundTime = now;
        soundManager.playSound(HIT_SOUND_KEYS[this.nextHitSoundIndex], { volume: Math.random() * 0.3 + 0.3 });
        this.nextHitSoundIndex = (this.nextHitSoundIndex + 1) % HIT_SOUND_KEYS.length;

        return result;
    }

    playDeathSound() {
        soundManager.playSound(DEATH_SOUND_KEY, { volume: 1 });
    }

    dieNormally() {
        this.playDeathSound();
        super.dieNormally();
    }

    dieFromElectricity() {
        this.playDeathSound();
        super.dieFromElectricity();
    }

    dieFromFire() {
        this.playDeathSound();
        super.dieFromFire();
    }

    getEnemySymbol() {
        return "Boss";
    }

    getSkeletonKey() {
        return "butcher-zombie-boss-data";
    }

    getAtlasKey() {
        return "all-atlas";
    }
}
