// -------------------------------------------------
// Enemy Configuration - Maps enemy symbols to classes per skin
// -------------------------------------------------

export const ENEMY_CONFIG = {
    graveyard: {
        M: () => import('../game/enemies/graveyard/MaleZombieCreep.js').then(m => m.MaleZombieCreep),
        F: () => import('../game/enemies/graveyard/FemaleZombieCreep.js').then(m => m.FemaleZombieCreep),
        B: () => import('../game/enemies/graveyard/BucketheadZombie.js').then(m => m.BucketheadZombie),
        Boss: () => import('../game/enemies/graveyard/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    },
};

/**
 * Get the enemy class for a given symbol and skin
 * @param {string} symbol - Enemy symbol (M, F, B, Boss)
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

