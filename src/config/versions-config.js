// -------------------------------------------------
// Versions Config - Per-version feature flags and overrides
// -------------------------------------------------

import { BoostersMenuMode, CameraZoomMode, CardId, PunkoTalksMode, PunkoWeapon, versionIds } from "./enums.js";

export const defaultConfig = {
    // camera zoom mode: CameraZoomMode enum values(original version used "all")
    cameraZoom: CameraZoomMode.none,
    // punko talking mode: PunkoTalksMode enum values (original version used "all")
    punkoTalks: PunkoTalksMode.none,
    // enable/disable use retry button at end of the game
    useRetryButtonAtEnd: true,
    // punko uses the weapon specified below
    punkoWeapon: PunkoWeapon.shotgun,
    // enable/disable enemies static until action
    enemiesStaticUntilAction: false,
    // boosters menu mode: BoostersMenuMode enum values
    boostersMenu: BoostersMenuMode.smallCards,
    // display the rewards at the end of the game
    showRewardsAtEnd: true,
    // enable/disable auto redirect to store on success
    showPlayNowInWinScreen: false,
    // enable/disable auto redirect to store on fail
    showPlayNowInFailScreen: true,
    // keep used cards visible in hand with reduced alpha (instead of removing them)
    keepUsedCardsInHand: true,
    // play appearance animation for Punko + companions before they can act
    playCharacterAppearanceAnimation: true,
    // enable/disable card cooldown
    cardCooldown: true,
    // initial mana count at game start (default 6)
    initialMana: 22,
    // mana regen: duration in ms for one mana to fill (default 2000)
    manaAutoFillDurationMs: 2000,
    // show card border behind hand pointer in card selector hint
    handPointerWithCardBorder: true,
    // show hand pointer pointing at first card in boosters menu (bobbing only)
    pointToCardInBoostersMenu: true,
    useNextLevelButtonInsteadOfPlayNow: true,
    // show retry button in fail screen
    showRetryInFailScreen: false,
    // open store link when retry button is clicked
    retryButtonOpenStoreLike: true,
    // show damage numbers on enemies
    showDamageNumbers: false,
    // enemies walk faster after using card - null to disable, or config object to enable
    enemiesWalkFasterAfterCardUsed: {
        speedMultiplier: 6,
        transitionDuration: 1000,
        delayMin: 2000,
        delayMax: 3000,
    },
    // card IDs that open the store link when chosen from player hand (empty = none)
    cardsThatOpenStoreLink: [],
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
                enemies: { y: 0 },
                boss: { y: 130 },
            },
        },
    },
    values: {
        boss: { speed: 16 },
        enemies: { speed: 10 },
        punko: {
            damage: 200,
            cooldowns: {
                normal: 1000,
                shotgun: 300,
            },
        },
        script1: {
            cardIds: [CardId.Jack, CardId.MagicShield, CardId.Alien],
        },
        script2: {
            cardIds: [CardId.Fireball],
        },
        cards: {

        },
    },
};

// Map of version names to their configs
export const versionConfigMap = {};
versionConfigMap[versionIds.default] = defaultConfig;
