// -------------------------------------------------
// Enemy Configuration - Maps enemy symbols to classes per skin
// -------------------------------------------------

export const ENEMY_CONFIG = {
    graveyard: {
        M: () => import('../game/enemies/graveyard/MaleZombieCreep.js').then(m => m.MaleZombieCreep),
        F: () => import('../game/enemies/graveyard/FemaleZombieCreep.js').then(m => m.FemaleZombieCreep),
    },
};

/**
 * Get the enemy class for a given symbol and skin
 * @param {string} symbol - Enemy symbol (M, F, B, b, Boss)
 * @param {string} skin - Skin name (graveyard, forest, etc.)
 * @returns {Promise<Function>} Promise that resolves to the enemy class constructor
 */
export async function getEnemyClass(symbol, skin) {
    const skinConfig = ENEMY_CONFIG[skin];
    if (!skinConfig) {
        throw new Error(`Unknown skin: ${skin}`);
    }

    const classLoader = skinConfig[symbol];
    if (!classLoader) {
        throw new Error(`Unknown enemy symbol "${symbol}" for skin "${skin}"`);
    }

    return await classLoader();
}

/**
 * Get the enemy class synchronously (requires classes to be already imported)
 * This is a convenience function for cases where you know the classes are already loaded
 * @param {string} symbol - Enemy symbol (M, F, B, b, Boss)
 * @param {string} skin - Skin name (graveyard, forest, etc.)
 * @returns {Function|null} The enemy class constructor or null if not found
 */
export function getEnemyClassSync(symbol, skin) {
    // This will only work if the classes are already imported
    // For now, we'll use the async version, but this can be extended
    // to maintain a cache of loaded classes
    return null;
}

