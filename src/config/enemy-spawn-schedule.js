// -------------------------------------------------
// Enemy Spawn Schedule Configuration
// -------------------------------------------------
// This file defines when and which enemies should spawn during the game.
// Times are specified in milliseconds.

export const ENEMY_SPAWN_SCHEDULE = {
    // Regular spawn phases - these define which enemy types can spawn at different times
    // Uses symbols: M = Male/PigBuilder, F = Female/PigFighter, B = Buckethead/PigAxe, b = Bat/Owl, Boss = ButcherZombieBoss
    phases: [
        {
            // Phase 1: 0-1 minute - Only male and female zombie creeps
            startTime: 0, // 0 milliseconds (game start)
            enemyTypes: ["M", "F"],
            // Optional: weights for probability distribution (equal weights by default)
            // weights: [1, 1]
        },
        {
            // Phase 2: 1-4 minutes - Creeps and buckethead zombies / pig axe
            startTime: 60000, // 1 minute = 60,000 milliseconds
            enemyTypes: ["M", "F", "B"],
            // Optional: weights for probability distribution
            // weights: [1, 1, 1] // Equal probability for all three
        },
        {
            // Phase 3: After 4 minutes - Only buckethead zombies / pig axe
            startTime: 240000, // 4 minutes = 240,000 milliseconds
            enemyTypes: ["B"],
        },
    ],

    // Special events - one-time spawns that don't affect the regular schedule
    specialEvents: [
        {
            time: 180000, // 3 minutes = 180,000 milliseconds
            enemyType: "Boss",
            count: 1, // Spawn 1 boss
        },
    ],
};

