// -------------------------------------------------
// Spine Asset Configuration - Maps asset keys to file names per skin
// -------------------------------------------------

export const SPINE_ASSET_CONFIG = {
    graveyard: {
        // Enemy assets
        "bat-data": "Bat.json",
        "buckethead-zombie-data": "Buckethead Zombie.json",
        "male-zombie-creep-data": "Male Zombie Creep.json",
        "female-zombie-creep-data": "Female Zombie Creep.json",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "butcher-zombie-boss-white-atlas": "Butcher Zombie Boss White.atlas",
        "all-atlas": "All.atlas",
    },
    forest: {
        // Enemy assets
        "owl-creep-data": "Owl Creep.json",
        "owl-creep-atlas": "Owl Creep.atlas",
        "owl-creep-white-atlas": "Owl Creep White.atlas",
        "pigaxe-creep-data": "PigAxe Creep.json",
        "pigaxe-creep-atlas": "PigAxe Creep.atlas",
        "pigaxe-creep-white-atlas": "PigAxe Creep White.atlas",
        "pigbuilder-creep-data": "PigBuilder Creep.json",
        "pigbuilder-creep-atlas": "PigBuilder Creep.atlas",
        "pigbuilder-creep-white-atlas": "PigBuilder Creep White.atlas",
        "pigfighter-creep-data": "PigFighter Creep.json",
        "pigfighter-creep-atlas": "PigFighter Creep.atlas",
        "pigfighter-creep-white-atlas": "PigFighter Creep White.atlas",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "butcher-zombie-boss-atlas": "Butcher Zombie Boss.atlas",
        "butcher-zombie-boss-white-atlas": "Butcher Zombie Boss White.atlas",
    },
    beach: {
        // Enemy assets
        "pelikan-creep-data": "Pelikan Creep.json",
        "pelikan-creep-atlas": "Pelikan Creep.atlas",
        "pelikan-creep-white-atlas": "Pelikan Creep White.atlas",
        "tritonbarbie-creep-data": "TritonBarbie Creep.json",
        "tritonbarbie-creep-atlas": "TritonBarbie Creep.atlas",
        "tritonbarbie-creep-white-atlas": "TritonBarbie Creep White.atlas",
        "tritonbomber-creep-data": "TritonBomber Creep.json",
        "tritonbomber-creep-atlas": "TritonBomber Creep.atlas",
        "tritonbomber-creep-white-atlas": "TritonBomber Creep White.atlas",
        "lifesaver-creep-data": "LifeSaver Creep.json",
        "lifesaver-creep-atlas": "LifeSaver Creep.atlas",
        "lifesaver-creep-white-atlas": "LifeSaver Creep White.atlas",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "butcher-zombie-boss-atlas": "Butcher Zombie Boss.atlas",
        "butcher-zombie-boss-white-atlas": "Butcher Zombie Boss White.atlas",
    },
    volcano: {
        // Enemy assets
        "pterodactyl-creep-data": "Pterodactyl Creep.json",
        "pterodactyl-creep-atlas": "Pterodactyl Creep.atlas",
        "pterodactyl-creep-white-atlas": "Pterodactyl Creep White.atlas",
        "demonfighter-male-creep-data": "DemonFighterMale Creep.json",
        "demonfighter-male-creep-atlas": "DemonFighterMale Creep.atlas",
        "demonfighter-male-creep-white-atlas": "DemonFighterMale Creep White.atlas",
        "demonfighter-female-creep-data": "DemonFighterFemale Creep.json",
        "demonfighter-female-creep-atlas": "DemonFighterFemale Creep.atlas",
        "demonfighter-female-creep-white-atlas": "DemonFighterFemale Creep White.atlas",
        "tyrannosaurus-elite-data": "Tyrannosaurus Elite.json",
        "tyrannosaurus-elite-atlas": "Tyrannosaurus Elite.atlas",
        "tyrannosaurus-elite-white-atlas": "Tyrannosaurus Elite White.atlas",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "butcher-zombie-boss-atlas": "Butcher Zombie Boss.atlas",
        "butcher-zombie-boss-white-atlas": "Butcher Zombie Boss White.atlas",
    },
    city: {
        // Enemy assets
        "pigeon-creep-data": "Pigeon Creep.json",
        "pigeon-creep-atlas": "Pigeon Creep.atlas",
        "pigeon-creep-white-atlas": "Pigeon Creep White.atlas",
        "goblinbaseball-creep-data": "GoblinBaseball Creep.json",
        "goblinbaseball-creep-atlas": "GoblinBaseball Creep.atlas",
        "goblinbaseball-creep-white-atlas": "GoblinBaseball Creep White.atlas",
        "goblinjogging-creep-data": "GoblinJogging Creep.json",
        "goblinjogging-creep-atlas": "GoblinJogging Creep.atlas",
        "goblinjogging-creep-white-atlas": "GoblinJogging Creep White.atlas",
        "goblin-suicide-data": "GoblinSuicide.json",
        "goblin-suicide-atlas": "GoblinSuicide.atlas",
        "goblin-suicide-white-atlas": "GoblinSuicide White.atlas",
        "butcher-zombie-boss-data": "Butcher Zombie Boss.json",
        "butcher-zombie-boss-atlas": "Butcher Zombie Boss.atlas",
        "butcher-zombie-boss-white-atlas": "Butcher Zombie Boss White.atlas",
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
