// -------------------------------------------------
// Enemy Manager - Handles enemy spawning and updates
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { ENEMY_SPAWN_SCHEDULE } from "../../config/enemy-spawn-schedule.js";
import { SKIN } from "../../config/skin-config.js";
import { getEnemyClass } from "../../config/enemy-config.js";
import { FlyingEnemy } from "./base/FlyingEnemy.js";

// Cache for loaded enemy classes
const enemyClassCache = new Map();

export class EnemyManager {
    constructor(scene) {
        this.scene = scene;
        this.enemies = [];
        this.spawnInterval = 2000; // Spawn every 2 seconds (in milliseconds)
        this.spawnTimer = 0;
        this.isActive = false;
        this.elapsedTime = 0; // Total elapsed game time in milliseconds
        this.processedEvents = new Set(); // Track which special events have been triggered
        this.gravestoneSpawnEnabled = true; // Whether zombies should use gravestone animation on spawn
        this.activeEnemiesStream = null; // Currently active scripted enemies stream (EnemiesStreamEvent), if any

        // Pre-load enemy classes for current skin
        this.preloadPromise = this.preloadEnemyClasses();
    }

    /**
     * Pre-load all enemy classes for the current skin
     */
    async preloadEnemyClasses() {
        const symbols = ["M", "F", "B", "b", "Boss"];
        const classNames = ["MaleZombieCreep", "FemaleZombieCreep", "BucketheadZombie", "Bat", "ButcherZombieBoss"];

        // Pre-load by symbol
        for (const symbol of symbols) {
            try {
                const EnemyClass = await getEnemyClass(symbol, SKIN);
                enemyClassCache.set(`${SKIN}-${symbol}`, EnemyClass);
            } catch (error) {
                console.warn(`Failed to pre-load enemy class for symbol "${symbol}":`, error);
            }
        }

        // Pre-load by class name (for backward compatibility)
        const classToSymbolMap = {
            MaleZombieCreep: "M",
            FemaleZombieCreep: "F",
            BucketheadZombie: "B",
            ButcherZombieBoss: "Boss",
            Bat: "b",
        };

        for (const className of classNames) {
            const symbol = classToSymbolMap[className];
            if (symbol) {
                const cacheKey = `${SKIN}-${className}`;
                const symbolCacheKey = `${SKIN}-${symbol}`;
                if (enemyClassCache.has(symbolCacheKey)) {
                    enemyClassCache.set(cacheKey, enemyClassCache.get(symbolCacheKey));
                }
            }
        }
    }

    /**
     * Start spawning enemies
     * @param {number} interval - Spawn interval in milliseconds (default: 2000)
     */
    start(interval = 2000) {
        this.spawnInterval = interval;
        this.isActive = true;
        this.spawnTimer = 0;
        this.elapsedTime = 0;
        this.processedEvents.clear();
    }

    /**
     * Stop spawning enemies
     */
    stop() {
        this.isActive = false;
    }

    /**
     * Register the currently active scripted enemies stream (called by EnemiesStreamEvent when it starts).
     * @param {Object} stream - EnemiesStreamEvent instance
     */
    registerEnemiesStream(stream) {
        this.activeEnemiesStream = stream;
    }

    /**
     * Unregister the stream (called by EnemiesStreamEvent when it stops).
     * @param {Object} stream - EnemiesStreamEvent instance
     */
    unregisterEnemiesStream(stream) {
        if (this.activeEnemiesStream === stream) {
            this.activeEnemiesStream = null;
        }
    }

    /**
     * Stop the currently active scripted enemies stream, if any.
     */
    stopEnemiesStream() {
        if (this.activeEnemiesStream) {
            this.activeEnemiesStream.stop();
        }
    }

    /**
     * Get the current spawn phase based on elapsed time
     * @returns {Object|null} The current phase object or null if no phase matches
     */
    getCurrentSpawnPhase() {
        // Find the phase that matches the current elapsed time
        // Phases are ordered by startTime, so we find the last phase that has started
        let currentPhase = null;
        for (const phase of ENEMY_SPAWN_SCHEDULE.phases) {
            if (this.elapsedTime >= phase.startTime) {
                currentPhase = phase;
            } else {
                break; // Phases are ordered, so we can stop here
            }
        }
        return currentPhase;
    }

    /**
     * Map enemy type string to constructor class
     * Supports both class names (for backward compatibility) and symbols (M, F, B, b, Boss)
     * @param {string} enemyType - The enemy type name or symbol
     * @returns {Function|null} The enemy constructor class (synchronous, uses cache)
     */
    getEnemyConstructor(enemyType) {
        // Check cache first
        const cacheKey = `${SKIN}-${enemyType}`;
        if (enemyClassCache.has(cacheKey)) {
            return enemyClassCache.get(cacheKey);
        }

        // Map class names to symbols for backward compatibility
        const classToSymbolMap = {
            MaleZombieCreep: "M",
            FemaleZombieCreep: "F",
            BucketheadZombie: "B",
            ButcherZombieBoss: "Boss",
            Bat: "b",
        };

        // Try to get symbol from class name, or use enemyType directly if it's already a symbol
        const symbol = classToSymbolMap[enemyType] || enemyType;

        // Check if we have the symbol cached
        const symbolCacheKey = `${SKIN}-${symbol}`;
        if (enemyClassCache.has(symbolCacheKey)) {
            const EnemyClass = enemyClassCache.get(symbolCacheKey);
            enemyClassCache.set(cacheKey, EnemyClass); // Cache by class name too
            return EnemyClass;
        }

        // If not in cache, try to load synchronously (this will only work if already loaded)
        // Otherwise, log a warning and return null
        console.warn(
            `Enemy class not pre-loaded for "${enemyType}" (symbol: "${symbol}", skin: "${SKIN}"). Pre-loading may not have completed yet.`
        );

        // Try async load as fallback (but this won't work synchronously)
        getEnemyClass(symbol, SKIN)
            .then(EnemyClass => {
                enemyClassCache.set(cacheKey, EnemyClass);
                enemyClassCache.set(symbolCacheKey, EnemyClass);
            })
            .catch(error => {
                console.error(`Failed to load enemy class for "${enemyType}":`, error);
            });

        return null;
    }

    /**
     * Select a random enemy type from the current phase
     * @param {Object} phase - The current spawn phase
     * @returns {string|null} The selected enemy type name
     */
    selectEnemyType(phase) {
        if (!phase || !phase.enemyTypes || phase.enemyTypes.length === 0) {
            return null;
        }

        // If weights are provided, use weighted random selection
        if (phase.weights && phase.weights.length === phase.enemyTypes.length) {
            const totalWeight = phase.weights.reduce((sum, weight) => sum + weight, 0);
            let random = Math.random() * totalWeight;

            for (let i = 0; i < phase.enemyTypes.length; i++) {
                random -= phase.weights[i];
                if (random <= 0) {
                    return phase.enemyTypes[i];
                }
            }
        }

        // Otherwise, use equal probability for all enemy types
        const randomIndex = Math.floor(Math.random() * phase.enemyTypes.length);
        return phase.enemyTypes[randomIndex];
    }

    /**
     * Spawn a specific enemy type at a random X position
     * @param {string} enemyType - The enemy type to spawn
     */
    spawnEnemyType(enemyType) {
        // Get random X position in design space (with some padding from edges)
        const padding = 40;
        const minX = padding;
        const maxX = screenUtils.getDesignWidth() - padding;
        const randomX = minX + Math.random() * (maxX - minX);

        // Start slightly above the top of screen (in design space) so they appear to come from off-screen
        const startY = 200;

        // Get the enemy constructor
        const EnemyClass = this.getEnemyConstructor(enemyType);
        if (!EnemyClass) {
            console.warn(`Unknown enemy type: ${enemyType}`);
            return;
        }

        // Create zombie
        const zombie = new EnemyClass(this.scene, randomX, startY);
        zombie.create();

        // Add to enemies array
        this.enemies.push(zombie);
    }

    /**
     * Spawn an enemy at a specific position
     * @param {number} x - X coordinate in design space
     * @param {number} y - Y coordinate in design space
     * @param {string} [enemyType] - Optional enemy type string. If not provided, uses current phase logic to select
     * @param {boolean} [playSpawnAnimation] - Whether to play a pop/spawn animation (default: false)
     * @param {string} [scriptId] - Optional script ID to track which script spawned this enemy
     */
    spawnEnemyAtPosition(x, y, enemyType = null, playSpawnAnimation = false, scriptId = null) {
        // Get the enemy constructor
        const EnemyClass = this.getEnemyConstructor(enemyType);
        if (!EnemyClass) {
            console.warn(`Unknown enemy type: ${enemyType}`);
            return;
        }

        // Create enemy at the specified position
        const enemy = new EnemyClass(this.scene, x, y);
        enemy.scriptId = scriptId; // Store script ID on enemy
        enemy.create();

        // Play spawn animation if requested
        if (playSpawnAnimation) {
            enemy.playSpawnAnimation();
        }

        // Add to enemies array
        this.enemies.push(enemy);
    }

    /**
     * Spawn a new zombie at a random X position at the top of the screen
     * Uses the current spawn phase to determine which enemy type to spawn
     */
    spawnZombie() {
        const currentPhase = this.getCurrentSpawnPhase();
        if (!currentPhase) {
            console.warn("No spawn phase available for current time");
            return;
        }

        const enemyType = this.selectEnemyType(currentPhase);
        if (!enemyType) {
            console.warn("No enemy type selected from current phase");
            return;
        }

        this.spawnEnemyType(enemyType);
    }

    /**
     * Update all enemies and handle spawning
     * Should be called from scene's update() method
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        // Update elapsed time
        if (this.isActive) {
            this.elapsedTime += delta;
        }

        // Check for special events that should trigger
        if (this.isActive && ENEMY_SPAWN_SCHEDULE.specialEvents) {
            for (const event of ENEMY_SPAWN_SCHEDULE.specialEvents) {
                // Create a unique key for this event
                const eventKey = `${event.time}-${event.enemyType}`;

                // Check if event should trigger and hasn't been processed yet
                if (this.elapsedTime >= event.time && !this.processedEvents.has(eventKey)) {
                    const count = event.count || 1;
                    for (let i = 0; i < count; i++) {
                        this.spawnEnemyType(event.enemyType);
                    }
                    // Mark event as processed
                    this.processedEvents.add(eventKey);
                }
            }
        }

        // Handle regular spawning
        if (this.isActive) {
            this.spawnTimer += delta;
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnZombie();
                this.spawnTimer = 0;
            }
        }

        // Update all enemies
        this.enemies.forEach(enemy => {
            if (enemy.isActive) {
                enemy.update(delta);
            }
        });

        // Tower-block check: set/clear blockingTower for non-flying enemies with walkArea
        if (this.scene.towersManager) {
            const towers = this.scene.towersManager.getTowers();
            this.enemies.forEach(enemy => {
                if (!enemy.isActive || enemy instanceof FlyingEnemy || !enemy.walkArea) {
                    return;
                }
                if (enemy.isDying()) {
                    return;
                }
                const walkBounds = enemy.getWalkAreaBounds();
                if (!walkBounds) {
                    return;
                }
                let blockedBy = null;
                for (const tower of towers) {
                    if (!tower.isActive) {
                        continue;
                    }
                    const towerBounds = tower.getBlockingAreaBounds();
                    if (!towerBounds) {
                        continue;
                    }
                    if (
                        walkBounds.left < towerBounds.right &&
                        walkBounds.right > towerBounds.left &&
                        walkBounds.top < towerBounds.bottom &&
                        walkBounds.bottom > towerBounds.top
                    ) {
                        blockedBy = tower;
                        break;
                    }
                }
                const wasBlocked = enemy.blockingTower !== null;
                enemy.blockingTower = blockedBy;
                if (blockedBy && !wasBlocked && enemy.playAnimation) {
                    enemy.playAnimation("attack", true);
                } else if (!blockedBy && wasBlocked && enemy.playAnimation) {
                    enemy.playAnimation("walk", true);
                }
            });
        }

        // Remove destroyed enemies and detect zombie death
        this.enemies = this.enemies.filter(enemy => {
            if (enemy.shouldRemove()) {
                // Zombie was killed - notify scene
                if (this.scene.onEnemyKilled) {
                    this.scene.onEnemyKilled(enemy);
                }
                return false;
            }
            return true;
        });
    }

    /**
     * Get all active enemies
     * @returns {Array} Array of active enemy instances
     */
    getEnemies() {
        return this.enemies.filter(enemy => enemy.isActive);
    }

    /**
     * Get all active enemies spawned by a specific script
     * @param {string} scriptId - The script ID to filter by
     * @returns {Array} Array of active enemy instances with matching scriptId
     */
    getEnemiesByScriptId(scriptId) {
        return this.enemies.filter(enemy => enemy.isActive && enemy.scriptId === scriptId);
    }

    /**
     * Check if all enemies from a specific script have died
     * @param {string} scriptId - The script ID to check
     * @returns {boolean} True if all enemies with this scriptId are dead (regardless of whether they're still animating)
     */
    areAllScriptEnemiesDead(scriptId) {
        const scriptEnemies = this.enemies.filter(enemy => enemy.scriptId === scriptId);
        return scriptEnemies.length === 0 || scriptEnemies.every(enemy => enemy.isDead);
    }

    /**
     * Clear all enemies
     */
    clear() {
        this.enemies.forEach(enemy => enemy.destroy());
        this.enemies = [];
    }

    /**
     * Set whether gravestone spawn animation should be used
     * @param {boolean} enabled - Whether gravestone spawn is enabled
     */
    setGravestoneSpawnEnabled(enabled) {
        this.gravestoneSpawnEnabled = enabled;
    }

    /**
     * Destroy the manager and clean up
     */
    destroy() {
        this.stop();
        this.clear();
    }
}
