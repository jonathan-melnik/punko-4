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
 * Spawn tuning for randomly spawned enemies.
 * - `weight`: Relative chance once this enemy is eligible.
 * - `minElapsedSeconds`: Minimum seconds since run start before this enemy can spawn.
 * - `minBoosterMenuShows`: Minimum number of boosters menu completions required.
 */
export const ENEMY_SPAWN_SELECTION_CONFIG = {
    M: { weight: 1, minElapsedSeconds: 0, minBoosterMenuShows: 0 },
    F: { weight: 1, minElapsedSeconds: 0, minBoosterMenuShows: 0 },
    B: { weight: 0.22, minElapsedSeconds: 12, minBoosterMenuShows: 1 },
    // Boss is forced once via ENEMY_FIRST_FORCED_SPAWN_CONFIG (no random boss spawns).
    Boss: { weight: 0, minElapsedSeconds: 25, minBoosterMenuShows: 3 },
};

/**
 * Optional first guaranteed spawn conditions (separate from weighted spawn eligibility).
 * - If `enabled` is true and the conditions are met, the first enemy of that type is forced.
 * - After the first forced spawn, that enemy type returns to weighted spawning only if its random weight is > 0.
 * - Use this for rare enemies that should reliably show up at least once.
 */
export const ENEMY_FIRST_FORCED_SPAWN_CONFIG = {
    B: { enabled: true, minElapsedSeconds: 7, minBoosterMenuShows: 1 },
    Boss: { enabled: true, minElapsedSeconds: 15, minBoosterMenuShows: 3 },
};

/**
 * Core combat stats by enemy symbol.
 * Keep these values centralized so enemy durability is easy to tune.
 */
export const ENEMY_STATS_CONFIG = {
    M: { health: 500 },
    F: { health: 500 },
    B: { health: 1800 },
    Boss: { health: 5000 },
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

/**
 * Get enemy combat stats for a symbol.
 * @param {string} symbol - Enemy symbol (M, F, B, Boss)
 * @returns {{health:number}}
 */
export function getEnemyStatsConfig(symbol) {
    return ENEMY_STATS_CONFIG[symbol] ?? ENEMY_STATS_CONFIG.M;
}

