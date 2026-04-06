// -------------------------------------------------
// Game enums - valid values for version config options
// -------------------------------------------------

export const CameraZoomMode = {
    none: "none",
    startOnly: "start-only",
    all: "all",
};

export const PunkoTalksMode = {
    none: "none",
    startOnly: "start-only",
    all: "all",
};

export const BoostersMenuMode = {
    none: "none",
    smallCards: "small-cards",
    bigCards: "big-cards",
};

export const PunkoWeapon = {
    normal: "normal",
    shotgun: "shotgun",
};

// For selecting which screen/state to start with (debugging/positioning)
export const StartOnIds = {
    default: "default", // Normal game start
    paused: "paused", // Start paused
    cardMenu: "cardMenu", // Show card select menu
    boostersMenu: "boostersMenu", // Show boosters menu (same cards as cardMenu)
    fail: "fail", // Show fail screen
    enemyPlacement: "enemyPlacement", // Enemy placement editor mode
};

/** Hand pointer / card selector direction for showCardSelector events */
export const HandPointerDirection = {
    vertical: "vertical",
    random: "random",
    alternateSides: "alternateSides",
};

/** Card IDs - use these instead of string literals */
export const CardId = {
    Jack: "jack",
    DoubleBalls: "double-balls",
    Alien: "alien",
    Punko: "punko",
    Razor: "razor",
    Fireball: "fireball",
    LightningBolt: "lightning-bolt",
    VolleyOfArrows: "volley-of-arrows",
    Snowball: "snowball",
};

/** Version identifiers for version config map */
export const versionIds = {
    baseConfig: "base-config",
    lowerBaseConfig: "lower-base-config",
    storeOnFifthBoosterPickConfig: "store-on-fifth-booster-pick-config",
    fireballPaffEffects: "fireball-paff-effects",
    noBoss: "no-boss",
    playButtonBottomCenter: "play-button-bottom-center",
    noAutomaticStoreOpen: "no-automatic-store-open",
    store4Shoots: "store-4-shoots",
    store5Shoots: "store-5-shoots",
    store10Shoots: "store-10-shoots",
    storeNever: "store-never",
};

export const EnemyIds = {
    zombieMale: "zombieMale",
    zombieFemale: "zombieFemale",
};

