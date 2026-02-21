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
    bazooka: "bazooka",
    crystalStaff: "crystal_staff",
    infernalAxe: "infernal_axe",
    katana: "katana",
    laserGun: "laser_gun",
    magicScepter: "magic_scepter",
    shotgun: "shotgun",
};

// For selecting which screen/state to start with (debugging/positioning)
export const StartOnIds = {
    default: "default", // Normal game start
    paused: "paused", // Start paused
    cardMenu: "cardMenu", // Show card select menu
    boostersMenu: "boostersMenu", // Show boosters menu (same cards as cardMenu)
    youWin: "youWin", // Show you win screen
    win: "win", // Show win screen
    retry: "retry", // Show retry screen
    fail: "fail", // Show fail screen
    rewards: "rewards", // Show rewards screen
    grid: "grid", // Show grid overlay
    thunderEvent: "thunderEvent", // Show thunder event
};

/** Hand pointer / card selector direction for showCardSelector events */
export const HandPointerDirection = {
    vertical: "vertical",
    random: "random",
    alternateSides: "alternateSides",
};

/** Card IDs - use these instead of string literals */
export const CardId = {
    VolleyOfArrows: "volley-of-arrows",
    Fireball: "fireball",
    LightningBolt: "lightning-bolt",
    Archer: "archer",
    ArcherEvo: "archer-evo",
};

/** Version identifiers for version config map */
export const versionIds = {
    default: "default",
    thunderToStore: "thunderToStore",
    withArcher: "withArcher",
    withArcherThunderToStore: "withArcherThunderToStore",
    // fastShooting: "fastShooting",
    withArcherMultiShooting: "withArcherMultiShooting",
    withArcherMultiShootingThunderToStore: "withArcherMultiShootingThunderToStore",
};

export const ScriptIds = {
    script1: "script1",
    script2: "script2",
    script2Archer: "script2Archer",
    script3: "script3",
    script3Archer: "script3Archer",
    script4: "script4",
    script4Archer: "script4Archer",
    script5Archer: "script5Archer",
};

export const EnemyIds = {
    boss: "boss",
    zombieMale: "zombieMale",
    zombieFemale: "zombieFemale",
    zombieBuckethead: "zombieBuckethead",
    zombieBat: "zombieBat",
};
