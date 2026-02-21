// -------------------------------------------------
// Versions Config - Per-version feature flags and overrides
// -------------------------------------------------

import { BoostersMenuMode, CameraZoomMode, CardId, PunkoTalksMode, PunkoWeapon, versionIds } from "./enums.js";

const baseConfig = {
    // camera zoom mode: CameraZoomMode enum values(original version used "all")
    cameraZoom: CameraZoomMode.all,
    // punko talking mode: PunkoTalksMode enum values (original version used "all")
    punkoTalks: PunkoTalksMode.all,
    // enable/disable use retry button at end of the game
    useRetryButtonAtEnd: true,
    // punko uses the weapon specified below
    punkoWeapon: PunkoWeapon.normal,
    // enable/disable enemies static until action
    enemiesStaticUntilAction: false,
    // boosters menu mode: BoostersMenuMode enum values
    boostersMenu: BoostersMenuMode.none,
    // display the rewards at the end of the game
    showRewardsAtEnd: false,
    // enable/disable auto redirect to store on success
    showPlayNowInWinScreen: false,
    // enable/disable auto redirect to store on fail
    showPlayNowInFailScreen: false,
    // keep used cards visible in hand with reduced alpha (instead of removing them)
    keepUsedCardsInHand: false,
    // enable/disable card cooldown
    cardCooldown: false,
    // initial mana count at game start (default 6)
    initialMana: 8,
    // mana regen: duration in ms for one mana to fill (default 2000)
    manaAutoFillDurationMs: 2000,
    // show card border behind hand pointer in card selector hint
    handPointerWithCardBorder: false,
    // show hand pointer pointing at first card in boosters menu (bobbing only)
    pointToCardInBoostersMenu: false,
    // show retry button in fail screen
    showRetryInFailScreen: false,
    // open store link when retry button is clicked
    retryButtonOpenStoreLike: false,
    // enemies walk faster after using card - null to disable, or config object to enable
    // speedMultiplier: factor to multiply speed by
    // transitionDuration: time in ms to ease from normal to max speed
    // delayMin/delayMax: random delay range in ms before speed increase triggers
    enemiesWalkFasterAfterCardUsed: null,
    // card IDs that open the store link when chosen from player hand (empty = none)
    cardsThatOpenStoreLink: [],
    values: {
        punko: {
            damage: 100,
        },
    },
};

export const defaultConfig = {
    ...baseConfig,
    cameraZoom: CameraZoomMode.none,
    punkoTalks: PunkoTalksMode.none,
    punkoWeapon: PunkoWeapon.shotgun,
    boostersMenu: BoostersMenuMode.bigCards,
    showRewardsAtEnd: true,
    keepUsedCardsInHand: true,
    cardCooldown: true,
    handPointerWithCardBorder: true,
    pointToCardInBoostersMenu: true,
    useNextLevelButtonInsteadOfPlayNow: true,
    showPlayNowInFailScreen: true,

    enemiesWalkFasterAfterCardUsed: {
        speedMultiplier: 6,
        transitionDuration: 1000,
        delayMin: 2000,
        delayMax: 3000,
    },
    showPunkoInBoostersMenu: {
        punkoWithCards: true,
        punkoAngry: true,
        punkoThunder: true,
    },
    hidePunkoWhenCardIsSelected: {
        punkoWithCards: true,
        punkoAngry: true,
        punkoThunder: true,
    },
    delays: {
        showBoostersMenu: {
            script1: 2000,
            script2: 1500,
            script3: 2000,
        },
    },
    offsets: {
        script2: {
            spawn: {
                enemies: {
                    y: 0,
                },
                boss: {
                    y: 130,
                },
            },
        },
    },
    values: {
        boss: {
            speed: 16,
        },
        enemies: {
            speed: 18,
        },
        punko: {
            damage: 100,
            cooldowns: {
                normal: 1000,
                shotgun: 500,
            },
        },
        script1: {
            // cardIds: [CardId.VolleyOfArrows, CardId.Archer],
        },
        script2: {
            // cardIds: [CardId.Fireball, CardId.Archer],
        },
    },
    enemiesAlignment: [
        "MB ",
        "Mb",
        "M",
        "B B",
        "FFM",
        "",
        "F M",
        "FM",
        "b M",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "b M",
        "MB ",
        "Mb",
        " FB",
        "MF",
        "",
        "B",
    ],
};

// add fast shooting to default
defaultConfig.values.punko.cooldowns.shotgun = 300;
defaultConfig.values.punko.damage = 50;

const withArcherConfig = {
    ...defaultConfig,
    initialMana: 6,
    manaAutoFillDurationMs: 3000,
    // showRetryInFailScreen: true,
    retryButtonOpenStoreLike: true,
    values: {
        ...defaultConfig.values,
        script1: {
            cardIds: [CardId.Archer, CardId.VolleyOfArrows],
        },
        script2: {
            cardIds: [CardId.Fireball],
        },
        cards: {
            archer: {
                firstCooldownMs: 30000,
            },
        },
    },
};

const thunderToStoreConfig = {
    ...defaultConfig,
    cardsThatOpenStoreLink: [CardId.LightningBolt],
};

const withArcherThunderToStoreConfig = {
    ...withArcherConfig,
    cardsThatOpenStoreLink: [CardId.LightningBolt],
};

const fastShootingConfig = {
    ...withArcherConfig,
    values: {
        ...withArcherConfig.values,
        punko: {
            damage: 100,
            cooldowns: {
                normal: 500,
                shotgun: 300,
            },
        },
    },
};

const withArcherMultiShooting = {
    ...withArcherConfig,
    // use collision shooting (no target; projectile damages what it overlaps, once per enemy per shot)
    useCollisionShooting: true,
    values: {
        ...withArcherConfig.values,
        punko: {
            damage: 50,
            cooldowns: {
                normal: 500,
                shotgun: 1000,
            },
        },
    },
};

const withArcherMultiShootingThunderToStore = {
    ...withArcherThunderToStoreConfig,
    // use collision shooting (no target; projectile damages what it overlaps, once per enemy per shot)
    useCollisionShooting: true,
    values: {
        ...withArcherConfig.values,
        punko: {
            damage: 50,
            cooldowns: {
                normal: 500,
                shotgun: 1000,
            },
        },
    },
};

// Map of version names to their configs
export const versionConfigMap = {};
versionConfigMap[versionIds.default] = defaultConfig;
versionConfigMap[versionIds.thunderToStore] = thunderToStoreConfig;
versionConfigMap[versionIds.withArcher] = withArcherConfig;
versionConfigMap[versionIds.withArcherThunderToStore] = withArcherThunderToStoreConfig;
// versionConfigMap[versionIds.fastShooting] = fastShootingConfig;
versionConfigMap[versionIds.withArcherMultiShooting] = withArcherMultiShooting;
versionConfigMap[versionIds.withArcherMultiShootingThunderToStore] = withArcherMultiShootingThunderToStore;
