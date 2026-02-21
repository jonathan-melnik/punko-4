import { SpawnEnemyEvent } from "./events/SpawnEnemyEvent.js";
import { CameraTransitionEvent } from "./events/CameraTransitionEvent.js";
import { WaitEvent } from "./events/WaitEvent.js";
import { SetShootingEnabledEvent } from "./events/SetShootingEnabledEvent.js";
import { SetGravestoneSpawnEnabledEvent } from "./events/SetGravestoneSpawnEnabledEvent.js";
import { SetCardsEvent } from "./events/SetCardsEvent.js";
import { AddCardsEvent } from "./events/AddCardsEvent.js";
import { ShowCardSelectorEvent } from "./events/ShowCardSelectorEvent.js";
import { ShowRedBorderEvent } from "./events/ShowRedBorderEvent.js";
import { HideRedBorderEvent } from "./events/HideRedBorderEvent.js";
import { ShowSurviveTheZombiesEvent } from "./events/ShowSurviveTheZombiesEvent.js";
import { HideSurviveTheZombiesEvent } from "./events/HideSurviveTheZombiesEvent.js";
import { ShowPunkoWithCardsEvent } from "./events/ShowPunkoWithCardsEvent.js";
import { ShowPunkoAngryEvent } from "./events/ShowPunkoAngryEvent.js";
import { ShowPunkoThunderEvent } from "./events/ShowPunkoThunderEvent.js";
import { StopEnemiesUntilCardUsedEvent } from "./events/StopEnemiesUntilCardUsedEvent.js";
import { StopShootingUntilCardUsedEvent } from "./events/StopShootingUntilCardUsedEvent.js";
import { ShowBoostersMenuEvent } from "./events/ShowBoostersMenuEvent.js";
import { PauseGameEvent } from "./events/PauseGameEvent.js";
import { PauseGameUntilCardUsedEvent } from "./events/PauseGameUntilCardUsedEvent.js";
import { RemoveCardCooldownEvent } from "./events/RemoveCardCooldownEvent.js";
import { EnemiesStreamEvent } from "./events/EnemiesStreamEvent.js";
import { StopEnemiesStreamEvent } from "./events/StopEnemiesStreamEvent.js";
import { BossEnemy } from "../enemies/base/BossEnemy.js";

class ScriptedEvents {
    constructor(scene) {
        this.scene = scene;
        this.events = [];
        this.currentEvent = null;
        this.currentEventIndex = 0;
        this.isPlaying = false;
        this.executionMode = "auto"; // "auto" or "manual"
        this.scriptId = null; // Unique ID for this script execution
        this.completionCheckInterval = null; // Interval for checking completion
        this.completionDelayTimer = null; // Timer for delay before completion
        this.script = null; // Store reference to the script being executed
    }

    setScript(script) {
        this.events = [];
        // Generate unique script ID for this execution
        this.scriptId = `script_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.script = script; // Store reference to the script being executed

        // Reset completion flags used by completion checks
        if (script.completionChecks && script.completionChecks.includes("boostersMenuCardSelected")) {
            this.scene.boostersMenuCardSelected = false;
        }

        for (const event of script.events) {
            if (event.type === "spawnEnemy") {
                this.events.push(
                    new SpawnEnemyEvent(this.scene, event.enemyType, event.x, event.y, event.playSpawnAnimation, this.scriptId)
                );
            } else if (event.type === "cameraTransition") {
                this.events.push(new CameraTransitionEvent(this.scene, event.transition));
            } else if (event.type === "wait") {
                this.events.push(new WaitEvent(this.scene, event.duration));
            } else if (event.type === "setShootingEnabled") {
                this.events.push(new SetShootingEnabledEvent(this.scene, event.enabled));
            } else if (event.type === "setGravestoneSpawnEnabled") {
                this.events.push(new SetGravestoneSpawnEnabledEvent(this.scene, event.enabled));
            } else if (event.type === "setCards") {
                this.events.push(new SetCardsEvent(this.scene, event.cardIds));
            } else if (event.type === "addCards") {
                this.events.push(new AddCardsEvent(this.scene, event.cardIds));
            } else if (event.type === "showCardSelector") {
                this.events.push(
                    new ShowCardSelectorEvent(this.scene, event.withHandPointer, event.dontWait, event.direction, event.movementLength)
                );
            } else if (event.type === "showRedBorder") {
                this.events.push(new ShowRedBorderEvent(this.scene));
            } else if (event.type === "hideRedBorder") {
                this.events.push(new HideRedBorderEvent(this.scene, event.duration));
            } else if (event.type === "showSurviveTheZombies") {
                this.events.push(new ShowSurviveTheZombiesEvent(this.scene, event.fadeDuration));
            } else if (event.type === "hideSurviveTheZombies") {
                this.events.push(new HideSurviveTheZombiesEvent(this.scene, event.fadeDuration));
            } else if (event.type === "showPunkoWithCards") {
                this.events.push(new ShowPunkoWithCardsEvent(this.scene, event.text, event.dontWait));
            } else if (event.type === "showPunkoAngry") {
                this.events.push(new ShowPunkoAngryEvent(this.scene, event.dontWait, event.dialogBubble));
            } else if (event.type === "showPunkoThunder") {
                this.events.push(new ShowPunkoThunderEvent(this.scene, event.dontWait));
            } else if (event.type === "stopEnemiesUntilCardUsed") {
                this.events.push(new StopEnemiesUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === "stopShootingUntilCardUsed") {
                this.events.push(new StopShootingUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === "showBoostersMenu") {
                this.events.push(new ShowBoostersMenuEvent(this.scene, event.cardIds, event.dontWait));
            } else if (event.type === "pauseGame") {
                this.events.push(new PauseGameEvent(this.scene, event.delay));
            } else if (event.type === "pauseGameUntilCardUsed") {
                this.events.push(new PauseGameUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === "removeCardCooldown") {
                this.events.push(new RemoveCardCooldownEvent(this.scene, event.cardId));
            } else if (event.type === "enemiesStream") {
                this.events.push(
                    new EnemiesStreamEvent(
                        this.scene,
                        event.enemyChances,
                        event.newRowY,
                        event.secondsPerRow,
                        event.enemiesPerRow,
                        this.scriptId,
                        {
                            rowCenterX: event.rowCenterX,
                            duration: event.duration,
                            playSpawnAnimation: event.playSpawnAnimation,
                        }
                    )
                );
            } else if (event.type === "stopEnemiesStream") {
                this.events.push(new StopEnemiesStreamEvent(this.scene));
            } else {
                console.error("Unknown event type: " + event.type);
            }
        }
    }

    /**
     * Start executing events in auto mode (sequential with promises)
     * @returns {Promise} Promise that resolves when all events complete
     */
    async play(script) {
        this.setScript(script);

        if (this.events.length === 0) {
            return Promise.resolve();
        }

        this.executionMode = "auto";
        this.isPlaying = true;
        this.currentEventIndex = 0;

        // Find the index of the last spawn event
        let lastSpawnEventIndex = -1;
        for (let i = this.events.length - 1; i >= 0; i--) {
            if (this.events[i] instanceof SpawnEnemyEvent) {
                lastSpawnEventIndex = i;
                break;
            }
        }

        // Track if completion monitoring has been started
        let completionMonitoringStarted = false;

        try {
            for (let i = 0; i < this.events.length; i++) {
                if (!this.isPlaying) {
                    break;
                }

                this.currentEventIndex = i;
                this.currentEvent = this.events[i];

                // Execute event and wait for it to complete (if it returns a promise)
                await this.currentEvent.execute();

                // Start completion monitoring immediately after the last spawn event completes
                // This allows wave completion detection even if UI events (like card selector) are still pending
                if (!completionMonitoringStarted && i === lastSpawnEventIndex && this.scriptId) {
                    this.startCompletionMonitoring();
                    completionMonitoringStarted = true;
                }
            }
        } catch (error) {
            console.error("Error executing scripted events:", error);
        } finally {
            this.isPlaying = false;
            this.currentEvent = null;
        }

        // If there were no spawn events, start monitoring after all events complete
        // (This handles edge cases where a script has no enemies)
        if (!completionMonitoringStarted && this.scriptId) {
            this.startCompletionMonitoring();
        }
    }

    /**
     * Start monitoring for script completion (when all enemies are dead)
     */
    startCompletionMonitoring() {
        // Clear any existing interval
        if (this.completionCheckInterval) {
            this.scene.time.removeEvent(this.completionCheckInterval);
        }

        // Check immediately first (in case all enemies are already dead or script had no enemies)
        this.checkCompletion();

        // Then check every 100ms if all script enemies are dead
        this.completionCheckInterval = this.scene.time.addEvent({
            delay: 100,
            loop: true,
            callback: () => {
                this.checkCompletion();
            },
        });
    }

    /**
     * Check if script completion condition is met and trigger callback if so
     */
    checkCompletion() {
        if (!this.scene.enemyManager || !this.script) {
            return;
        }

        // Check all completion conditions from the script
        const allChecksPassed = this.script.completionChecks.every(check => this.evaluateCompletionCheck(check));

        if (allChecksPassed) {
            // If delay timer is already running, don't start another one
            if (this.completionDelayTimer) {
                return;
            }

            // Stop the completion check interval
            if (this.completionCheckInterval) {
                this.scene.time.removeEvent(this.completionCheckInterval);
                this.completionCheckInterval = null;
            }

            // If there's a delay, start a timer; otherwise call completion immediately
            if (this.script.delayToComplete > 0) {
                this.completionDelayTimer = this.scene.time.delayedCall(this.script.delayToComplete, () => {
                    this.completionDelayTimer = null;
                    this.script.onCompletion();
                });
            } else {
                this.script.onCompletion();
            }
        }
    }

    /**
     * Evaluate a single completion check
     * @param {string} check - The check to evaluate
     * @returns {boolean} - Whether the check passes
     */
    evaluateCompletionCheck(check) {
        switch (check) {
            case "allScriptEnemiesDead":
                return this.scene.enemyManager.areAllScriptEnemiesDead(this.scriptId);

            case "noActiveFireballOnScreen":
                return !this.scene.hasActiveFireballsOnScreen();

            case "allScriptEnemiesDeadMinusBoss": {
                // Get all alive enemies from this script
                const allScriptEnemies = this.scene.enemyManager.enemies.filter(enemy => enemy.scriptId === this.scriptId && !enemy.isDead);
                const nonBossEnemies = allScriptEnemies.filter(enemy => !(enemy instanceof BossEnemy));
                return nonBossEnemies.length === 0;
            }

            case "allEnemiesDead":
                // Check if all enemies are dead (regardless of which script spawned them)
                return this.scene.enemyManager.enemies.every(enemy => enemy.isDead);

            case "allEnemiesDeadMinusBoss": {
                const aliveEnemies = this.scene.enemyManager.enemies.filter(enemy => !enemy.isDead);
                const aliveNonBoss = aliveEnemies.filter(enemy => !(enemy instanceof BossEnemy));
                return aliveNonBoss.length === 0;
            }

            case "boostersMenuCardSelected":
                return !!this.scene.boostersMenuCardSelected;

            case "secondTowerPlaced":
                return this.scene.towersManager.towers.length >= 2;

            default:
                console.warn(`Unknown completion check: ${check}`);
                return true;
        }
    }

    /**
     * Start executing events in manual mode (requires nextEvent() calls)
     */
    start(script) {
        this.setScript(script);
        if (this.events.length === 0) {
            return;
        }

        this.executionMode = "manual";
        this.currentEventIndex = 0;
        this.currentEvent = this.events[this.currentEventIndex];
        this.currentEvent.execute();
    }

    /**
     * Execute the next event in manual mode
     * @returns {Promise} Promise that resolves when the event completes
     */
    async nextEvent() {
        if (this.executionMode !== "manual") {
            console.warn("nextEvent() called but execution mode is not 'manual'");
            return Promise.resolve();
        }

        this.currentEventIndex++;
        if (this.currentEventIndex >= this.events.length) {
            this.currentEvent = null;
            return Promise.resolve();
        }

        this.currentEvent = this.events[this.currentEventIndex];
        return this.currentEvent.execute();
    }

    /**
     * Stop the current execution
     */
    stop() {
        this.isPlaying = false;
        this.currentEvent = null;

        // Stop completion monitoring if active
        if (this.completionCheckInterval) {
            this.scene.time.removeEvent(this.completionCheckInterval);
            this.completionCheckInterval = null;
        }

        // Clear completion delay timer if active
        if (this.completionDelayTimer) {
            this.scene.time.removeEvent(this.completionDelayTimer);
            this.completionDelayTimer = null;
        }

        // Stop any long-running events (e.g. EnemiesStreamEvent)
        for (const event of this.events) {
            if (event.stop && typeof event.stop === "function") {
                event.stop();
            }
        }
    }

    /**
     * Clean up hand pointer from current event or any ShowCardSelectorEvent in the events array
     */
    cleanupHandPointer() {
        // Check current event first
        if (this.currentEvent instanceof ShowCardSelectorEvent) {
            this.currentEvent.cleanupHandPointer();
        }

        // Also check all events in case one is still active
        // Clean up ALL ShowCardSelectorEvent instances with withHandPointer enabled,
        // not just ones that already have a handPointer (the checkInterval might create one later)
        for (const event of this.events) {
            if (event instanceof ShowCardSelectorEvent && event.withHandPointer) {
                event.cleanupHandPointer();
            }
        }
    }
}

export { ScriptedEvents };
