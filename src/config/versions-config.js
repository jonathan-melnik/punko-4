// -------------------------------------------------
// Versions Config - Per-version feature flags and overrides
// -------------------------------------------------

import { BoostersMenuMode, CameraZoomMode, CardId, PunkoTalksMode, PunkoWeapon, versionIds } from "./enums.js";

export const defaultConfig = {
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
    // show card border behind hand pointer in card selector hint
    handPointerWithCardBorder: true,
    // show hand pointer pointing at first card in boosters menu (bobbing only)
    pointToCardInBoostersMenu: true,
    // show retry button in fail screen
    showRetryInFailScreen: false,
    // open store link when retry button is clicked
    retryButtonOpenStoreLike: true,
    // show damage numbers on enemies
    showDamageNumbers: false,
    debugCardIds: [CardId.Jack, CardId.Razor, CardId.Alien],
    values: {
        enemies: { speed: 14 },
        punko: {
            damage: 200,
            cooldowns: {
                normal: 1000,
                shotgun: 300,
            },
        },
    },
};

// Map of version names to their configs
export const versionConfigMap = {};
versionConfigMap[versionIds.default] = defaultConfig;
