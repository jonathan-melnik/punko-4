// -------------------------------------------------
// Enemy Configuration - Maps enemy symbols to classes per skin
// -------------------------------------------------

export const ENEMY_CONFIG = {
    graveyard: {
        M: () => import('../game/enemies/graveyard/MaleZombieCreep.js').then(m => m.MaleZombieCreep),
        F: () => import('../game/enemies/graveyard/FemaleZombieCreep.js').then(m => m.FemaleZombieCreep),
        B: () => import('../game/enemies/graveyard/BucketheadZombie.js').then(m => m.BucketheadZombie),
        b: () => import('../game/enemies/graveyard/Bat.js').then(m => m.Bat),
        Boss: () => import('../game/enemies/graveyard/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    },
    forest: {
        M: () => import('../game/enemies/forest/PigBuilder.js').then(m => m.PigBuilder),
        F: () => import('../game/enemies/forest/PigFighter.js').then(m => m.PigFighter),
        B: () => import('../game/enemies/forest/PigAxe.js').then(m => m.PigAxe),
        b: () => import('../game/enemies/forest/Owl.js').then(m => m.Owl),
        Boss: () => import('../game/enemies/forest/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    },
    beach: {
        M: () => import('../game/enemies/beach/TritonBomber.js').then(m => m.TritonBomber),
        F: () => import('../game/enemies/beach/TritonBarbie.js').then(m => m.TritonBarbie),
        B: () => import('../game/enemies/beach/LifeSaver.js').then(m => m.LifeSaver),
        b: () => import('../game/enemies/beach/Pelikan.js').then(m => m.Pelikan),
        Boss: () => import('../game/enemies/beach/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    },
    volcano: {
        M: () => import('../game/enemies/volcano/DemonFighterMale.js').then(m => m.DemonFighterMale),
        F: () => import('../game/enemies/volcano/DemonFighterFemale.js').then(m => m.DemonFighterFemale),
        B: () => import('../game/enemies/volcano/TyrannosaurusElite.js').then(m => m.TyrannosaurusElite),
        b: () => import('../game/enemies/volcano/Pterodactyl.js').then(m => m.Pterodactyl),
        Boss: () => import('../game/enemies/volcano/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    },
    city: {
        M: () => import('../game/enemies/city/GoblinBaseball.js').then(m => m.GoblinBaseball),
        F: () => import('../game/enemies/city/GoblinJogging.js').then(m => m.GoblinJogging),
        B: () => import('../game/enemies/city/GoblinSuicide.js').then(m => m.GoblinSuicide),
        b: () => import('../game/enemies/city/Pigeon.js').then(m => m.Pigeon),
        Boss: () => import('../game/enemies/city/ButcherZombieBoss.js').then(m => m.ButcherZombieBoss),
    }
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

