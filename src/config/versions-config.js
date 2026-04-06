// -------------------------------------------------
// Versions Config - Per-version feature flags and overrides
// -------------------------------------------------

import { CardId, versionIds } from "./enums.js";
import { PUNKO_BASE_DAMAGE } from "./damage-config.js";

const baseConfig = {
    // enable/disable use retry button at end of the game
    useRetryButtonAtEnd: true,
    // enable/disable enemies static until action
    enemiesStaticUntilAction: false,
    // enable/disable auto redirect to store on fail
    showPlayNowInFailScreen: true,
    // move top-left Play Now button to bottom-center of the viewport
    playNowButtonBottomCenter: false,
    // initial mana count at game start (default 6)
    initialMana: 22,
    // mana regen: duration in ms for one mana to fill (default 2000)
    manaAutoFillDurationMs: 2000,
    // show hand pointer pointing at first card in boosters menu (bobbing only)
    pointToCardInBoostersMenu: true,
    // use big cards in boosters menu
    useBigCardsInBoostersMenu: true,
    // show retry button in fail screen
    showRetryInFailScreen: false,
    // open store link when retry button is clicked
    retryButtonOpenStoreLike: true,
    // open store link when this boosters card pick count is reached
    storeOpenOnBoosterPickCount: 4,
    // after storeOpenOnBoosterPickCount is reached, open store every N booster picks (levels)
    // 1 = every pick (legacy behavior), 2 = every other pick, 3 = every third pick, etc.
    storeOpenOnBoosterPickInterval: 3,
    // Open store on the next shot tap after every X completed shot turns.
    // null/undefined/Infinity/<=0 disables shot-based store opens.
    storeOpenOnShotAttemptCount: null,
    // hide Punko from boosters and auto-level Punko on each boosters pick
    autoLevelPunkoOnBoosterPick: true,
    // optional dedicated Punko level-up path to use when autoLevelPunkoOnBoosterPick is enabled
    // set to null/empty to fallback to default/random path selection
    autoLevelPunkoLevelUpPathId: "autoBoosterPick",
    // non-production only: when true, disable auto-open store on configured boosters card pick
    disableStoreOpenOnFourthBoosterPick: false,
    // show damage numbers on enemies
    showDamageNumbers: false,
    // globally allow/disallow boss spawns (forced and weighted)
    allowBossSpawn: true,
    // Fireball level-up behavior:
    // false => increase projectile count per level (legacy)
    // true => keep one projectile and scale it by level (1x, 1.5x, 2.3x)
    useFireballScaleLevelUp: true,
    // Visual size multiplier for Fireball per level when using skin-based level-up.
    // Useful to compensate oversized skins (e.g. make Mega smaller) without changing AoE.
    fireballVisualScaleByLevel: {
        1: 1,
        2: 0.9,
        3: 0.6,
    },
    // Fireball destroy visual:
    // false => use legacy destroy effect (playDestroyEffect)
    // true => use new Fireball Hit Effects by level (playDestroyEffect2)
    useFireballHitDestroyEffect: false,
    debugCardIds: [CardId.Punko],
    useDebugCardIds: false,
    values: {
        enemies: {
            speed: 14,
            // Per-zombie random speed multiplier range to avoid synchronized movement.
            // 1.0 means base speed, values below/above slow down/speed up individual zombies.
            speedVarianceMin: 1.0,
            speedVarianceMax: 1.0,
            // Enemy spawning tuning by Punko level (1-based).
            // - `spawnIntervalMs`: global interval between spawn attempts.
            // - `spawnWeightMultipliers`: per-enemy multiplier applied on top of base spawn weights.
            //   Example: B: 1.6 means Buckethead spawns 60% more often (when eligible).
            // - `enemySpeedMultiplier`: global movement multiplier for all enemies.
            // - `enemySpeedMultipliersByType`: optional per-enemy movement multiplier on top of global one.
            // If a level key is missing, the nearest lower level config is used.
            spawnByLevel: {
                1: {
                    spawnIntervalMs: 650,
                    enemySpeedMultiplier: 1,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 0.8,
                        Boss: 0,
                    },
                },
                2: {
                    spawnIntervalMs: 600,
                    enemySpeedMultiplier: 1.08,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 0.8,
                        Boss: 0,
                    },
                },
                3: {
                    spawnIntervalMs: 550,
                    enemySpeedMultiplier: 1.25,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 0.85,
                        Boss: 0,
                    },
                },
                4: {
                    spawnIntervalMs: 500,
                    enemySpeedMultiplier: 1.3,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 0.9,
                        Boss: 0,
                    },
                },
                5: {
                    spawnIntervalMs: 400,
                    enemySpeedMultiplier: 1.45,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 1.5,
                        Boss: 0,
                    },
                },
                6: {
                    spawnIntervalMs: 400,
                    enemySpeedMultiplier: 1.75,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 1.5,
                        Boss: 0,
                    },
                },
                7: {
                    spawnIntervalMs: 250,
                    enemySpeedMultiplier: 2.25,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 1.5,
                        Boss: 0,
                    },
                },
                8: {
                    spawnIntervalMs: 250,
                    enemySpeedMultiplier: 2.5,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 1.5,
                        Boss: 0,
                    },
                },
                9: {
                    spawnIntervalMs: 200,
                    enemySpeedMultiplier: 2.75,
                    spawnWeightMultipliers: {
                        M: 1,
                        F: 1,
                        B: 1.5,
                        Boss: 0,
                    },
                },
            },
        },
        punko: {
            damage: PUNKO_BASE_DAMAGE,
            cooldowns: {
                normal: 1000,
                shotgun: 300,
            },
        },
    },
    // vertical offset for all base-related anchors (Punko, companions, base art, shield, enemy anchor)
    baseAreaOffsetY: 70,
    playCharacterAppearanceAnimation: true,
    showManaMeter: false,
    showHealthMeter: false,
};

export const lowerBaseConfig = {
    ...baseConfig,
    baseAreaOffsetY: 100,
};

export const storeOnFifthBoosterPickConfig = {
    ...baseConfig,
    storeOpenOnBoosterPickCount: 5,
};

export const fireballPaffEffects = {
    ...baseConfig,
    useFireballHitDestroyEffect: true,
};

export const noBossConfig = {
    ...baseConfig,
    allowBossSpawn: false,
};

export const playButtonBottomCenterConfig = {
    ...baseConfig,
    playNowButtonBottomCenter: true,
};

export const noAutomaticStoreOpenConfig = {
    ...baseConfig,
    storeOpenOnBoosterPickCount: 99999,
    playNowButtonBottomCenter: true,
};

export const store4ShootsConfig = {
    ...baseConfig,
    storeOpenOnShotAttemptCount: 4,
};

export const store5ShootsConfig = {
    ...baseConfig,
    storeOpenOnShotAttemptCount: 5,
};

export const store10ShootsConfig = {
    ...baseConfig,
    storeOpenOnShotAttemptCount: 10,
};

export const storeNeverConfig = {
    ...baseConfig,
    storeOpenOnShotAttemptCount: null,
};

// Keep backward compatibility for consumers that import defaultConfig.
export const defaultConfig = baseConfig;
export const debugVersion = versionIds.baseConfig;

// Map of version names to their configs
export const versionConfigMap = {};
versionConfigMap[versionIds.store4Shoots] = store4ShootsConfig;
versionConfigMap[versionIds.store5Shoots] = store5ShootsConfig;
versionConfigMap[versionIds.store10Shoots] = store10ShootsConfig;
versionConfigMap[versionIds.storeNever] = storeNeverConfig;