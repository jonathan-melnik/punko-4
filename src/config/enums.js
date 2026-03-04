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
    Alien: "alien",
    Punko: "punko",
    Razor: "razor",
    MagicShield: "magic-shield",
};

/** Version identifiers for version config map */
export const versionIds = {
    default: "default",
    offset100WithMeters: "offset100-with-meters",
    offset100WithoutMeters: "offset100-without-meters",
    offset100WithoutMetersStoreOnFifthBoosterPick: "offset100-without-meters-store-on-fifth-booster-pick",
    offset0WithMeters: "offset0-with-meters",
};

export const ScriptIds = {
    script1: "script1",
    script2: "script2",
    script3: "script3",
    script4: "script4",
};

export const EnemyIds = {
    zombieMale: "zombieMale",
    zombieFemale: "zombieFemale",
};

/** Scripted event types (event.type in script descriptors) */
export const EventType = {
    spawnEnemy: "spawnEnemy",
    cameraTransition: "cameraTransition",
    wait: "wait",
    setShootingEnabled: "setShootingEnabled",
    setGravestoneSpawnEnabled: "setGravestoneSpawnEnabled",
    setCards: "setCards",
    addCards: "addCards",
    showCardSelector: "showCardSelector",
    showRedBorder: "showRedBorder",
    hideRedBorder: "hideRedBorder",
    showSurviveTheZombies: "showSurviveTheZombies",
    hideSurviveTheZombies: "hideSurviveTheZombies",
    stopEnemiesUntilCardUsed: "stopEnemiesUntilCardUsed",
    stopShootingUntilCardUsed: "stopShootingUntilCardUsed",
    showBoostersMenu: "showBoostersMenu",
    pauseGame: "pauseGame",
    pauseGameUntilCardUsed: "pauseGameUntilCardUsed",
    removeCardCooldown: "removeCardCooldown",
    enemiesStream: "enemiesStream",
    stopEnemiesStream: "stopEnemiesStream",
    setEnemySpawnerRate: "setEnemySpawnerRate",
    startEnemySpawner: "startEnemySpawner",
};
