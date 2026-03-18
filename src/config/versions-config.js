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
    // hide Punko from boosters and auto-level Punko on each boosters pick
    autoLevelPunkoOnBoosterPick: true,
    // optional dedicated Punko level-up path to use when autoLevelPunkoOnBoosterPick is enabled
    // set to null/empty to fallback to default/random path selection
    autoLevelPunkoLevelUpPathId: "autoBoosterPick",
    // non-production only: when true, disable auto-open store on configured boosters card pick
    disableStoreOpenOnFourthBoosterPick: false,
    // show damage numbers on enemies
    showDamageNumbers: false,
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
    debugCardIds: [CardId.Punko],
    useDebugCardIds: false,
    values: {
        enemies: {
            speed: 14,
            // Per-zombie random speed multiplier range to avoid synchronized movement.
            // 1.0 means base speed, values below/above slow down/speed up individual zombies.
            speedVarianceMin: 1.0,
            speedVarianceMax: 1.0,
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
};

export const offset100WithoutMetersConfig = {
    ...baseConfig,
    showManaMeter: false,
    showHealthMeter: false,
};

export const offset100WithoutMetersStoreOnFifthBoosterPickConfig = {
    ...offset100WithoutMetersConfig,
    storeOpenOnBoosterPickCount: 5,
};

export const offset100WithMetersConfig = {
    ...baseConfig,
    showManaMeter: true,
    showHealthMeter: true,
};

export const offset0WithMetersConfig = {
    ...baseConfig,
    baseAreaOffsetY: 0,
    showManaMeter: true,
    showHealthMeter: true,
    values: {
        ...baseConfig.values,
        enemies: {
            speed: 10,
            speedVarianceMin: 1.0,
            speedVarianceMax: 1.0,
        },
    }
};

// Keep backward compatibility for consumers that import defaultConfig.
export const defaultConfig = offset100WithoutMetersConfig;
export const debugVersion = versionIds.default;

// Map of version names to their configs
export const versionConfigMap = {};
versionConfigMap[versionIds.default] = defaultConfig;
versionConfigMap[versionIds.offset100WithMeters] = offset100WithMetersConfig;
versionConfigMap[versionIds.offset100WithoutMeters] = offset100WithoutMetersConfig;
versionConfigMap[versionIds.offset100WithoutMetersStoreOnFifthBoosterPick] = offset100WithoutMetersStoreOnFifthBoosterPickConfig;
versionConfigMap[versionIds.offset0WithMeters] = offset0WithMetersConfig;
