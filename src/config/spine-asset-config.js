// -------------------------------------------------
// Spine Asset Configuration - Maps asset keys to file names per skin
// -------------------------------------------------

export const SPINE_ASSET_CONFIG = {
    graveyard: {
        // Enemy assets
        "male-zombie-creep-data": "Male Zombie Creep.json",
        "female-zombie-creep-data": "Female Zombie Creep.json",
        "buckethead-zombie-data": "Buckethead Zombie.json",
        "conehead-zombie-unit-data": "Conehead Zombie Unit.json",
        "zombie-dog-data": "ZombieDog.json",
        "balls-bomb-data": "Balls Bomb.json",
        "boom-effect-data": "Boom Effect.json",
        "fire-ball-data": "Fire-ball.json",
        // Uses textures from shared Punko-4.atlas (all-atlas), not a separate .atlas file.
        "zombie-breaker-particles-data": "ZombieBreakerParticles.json",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "all-atlas": "Punko-4.atlas",
    },
};

/**
 * Get the file name for an asset key in the current skin
 * @param {string} assetKey - The asset key (e.g., "bat-data", "bat-atlas")
 * @param {string} skin - The skin name (e.g., "graveyard", "forest")
 * @returns {string|null} The file name or null if not found
 */
export function getSpineAssetFileName(assetKey, skin) {
    const skinConfig = SPINE_ASSET_CONFIG[skin];
    if (!skinConfig) {
        return null;
    }
    return skinConfig[assetKey] || null;
}

/**
 * Get all asset keys for a given skin
 * @param {string} skin - The skin name
 * @returns {Array<string>} Array of asset keys
 */
export function getSpineAssetKeys(skin) {
    const skinConfig = SPINE_ASSET_CONFIG[skin];
    if (!skinConfig) {
        return [];
    }
    return Object.keys(skinConfig);
}
