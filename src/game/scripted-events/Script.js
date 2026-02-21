import { EventType } from "../../config/enums.js";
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
import { SetEnemySpawnerRateEvent } from "./events/SetEnemySpawnerRateEvent.js";
import { StartEnemySpawnerEvent } from "./events/StartEnemySpawnerEvent.js";
import { BossEnemy } from "../enemies/base/BossEnemy.js";

class Script {
    constructor(scene, id, completionChecks = [], delayToComplete = 0) {
        this.scene = scene;
        this.id = id;
        this.events = [];
        this.completionChecks = completionChecks;
        this.delayToComplete = delayToComplete;

        // Execution state (per run)
        this._compiledEvents = [];
        this.currentEvent = null;
        this.currentEventIndex = 0;
        this.isPlaying = false;
        this.executionMode = "auto"; // "auto" or "manual"
        this.scriptId = null;
        this.completionCheckInterval = null;
        this.completionDelayTimer = null;
        this._onCompleteCallback = null;
    }

    addEvent(event) {
        this.events.push(event);
    }

    getEvents() {
        return this.events;
    }

    getEvent(index) {
        return this.events[index];
    }

    getEventCount() {
        return this.events.length;
    }

    async onCompletion() {
        throw new Error("onCompletion not implemented");
    }

    /**
     * Compile this script's event descriptors into Event instances for this run.
     */
    _compileEvents() {
        this.scriptId = `script_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this._compiledEvents = [];

        if (this.completionChecks && this.completionChecks.includes("boostersMenuCardSelected")) {
            this.scene.boostersMenuCardSelected = false;
        }

        for (const event of this.events) {
            if (event.type === EventType.spawnEnemy) {
                this._compiledEvents.push(
                    new SpawnEnemyEvent(this.scene, event.enemyType, event.x, event.y, event.playSpawnAnimation, this.scriptId)
                );
            } else if (event.type === EventType.cameraTransition) {
                this._compiledEvents.push(new CameraTransitionEvent(this.scene, event.transition));
            } else if (event.type === EventType.wait) {
                this._compiledEvents.push(new WaitEvent(this.scene, event.duration));
            } else if (event.type === EventType.setShootingEnabled) {
                this._compiledEvents.push(new SetShootingEnabledEvent(this.scene, event.enabled));
            } else if (event.type === EventType.setGravestoneSpawnEnabled) {
                this._compiledEvents.push(new SetGravestoneSpawnEnabledEvent(this.scene, event.enabled));
            } else if (event.type === EventType.setCards) {
                this._compiledEvents.push(new SetCardsEvent(this.scene, event.cardIds));
            } else if (event.type === EventType.addCards) {
                this._compiledEvents.push(new AddCardsEvent(this.scene, event.cardIds));
            } else if (event.type === EventType.showCardSelector) {
                this._compiledEvents.push(
                    new ShowCardSelectorEvent(this.scene, event.withHandPointer, event.dontWait, event.direction, event.movementLength)
                );
            } else if (event.type === EventType.showRedBorder) {
                this._compiledEvents.push(new ShowRedBorderEvent(this.scene));
            } else if (event.type === EventType.hideRedBorder) {
                this._compiledEvents.push(new HideRedBorderEvent(this.scene, event.duration));
            } else if (event.type === EventType.showSurviveTheZombies) {
                this._compiledEvents.push(new ShowSurviveTheZombiesEvent(this.scene, event.fadeDuration));
            } else if (event.type === EventType.hideSurviveTheZombies) {
                this._compiledEvents.push(new HideSurviveTheZombiesEvent(this.scene, event.fadeDuration));
            } else if (event.type === EventType.showPunkoWithCards) {
                this._compiledEvents.push(new ShowPunkoWithCardsEvent(this.scene, event.text, event.dontWait));
            } else if (event.type === EventType.showPunkoAngry) {
                this._compiledEvents.push(new ShowPunkoAngryEvent(this.scene, event.dontWait, event.dialogBubble));
            } else if (event.type === EventType.showPunkoThunder) {
                this._compiledEvents.push(new ShowPunkoThunderEvent(this.scene, event.dontWait));
            } else if (event.type === EventType.stopEnemiesUntilCardUsed) {
                this._compiledEvents.push(new StopEnemiesUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === EventType.stopShootingUntilCardUsed) {
                this._compiledEvents.push(new StopShootingUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === EventType.showBoostersMenu) {
                this._compiledEvents.push(new ShowBoostersMenuEvent(this.scene, event.cardIds, event.dontWait));
            } else if (event.type === EventType.pauseGame) {
                this._compiledEvents.push(new PauseGameEvent(this.scene, event.delay));
            } else if (event.type === EventType.pauseGameUntilCardUsed) {
                this._compiledEvents.push(new PauseGameUntilCardUsedEvent(this.scene, event.dontWait));
            } else if (event.type === EventType.removeCardCooldown) {
                this._compiledEvents.push(new RemoveCardCooldownEvent(this.scene, event.cardId));
            } else if (event.type === EventType.enemiesStream) {
                this._compiledEvents.push(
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
            } else if (event.type === EventType.stopEnemiesStream) {
                this._compiledEvents.push(new StopEnemiesStreamEvent(this.scene));
            } else if (event.type === EventType.setEnemySpawnerRate) {
                const intervalMs = event.intervalMs ?? (event.intervalSeconds != null ? event.intervalSeconds * 1000 : 2000);
                this._compiledEvents.push(new SetEnemySpawnerRateEvent(this.scene, intervalMs));
            } else if (event.type === EventType.startEnemySpawner) {
                this._compiledEvents.push(new StartEnemySpawnerEvent(this.scene, event.configUrl ?? null));
            } else {
                console.error("Unknown event type: " + event.type);
            }
        }
    }

    /**
     * Start executing events in auto mode (sequential with promises).
     * @param {Function} [onComplete] - Optional callback invoked when script completion conditions are met (after onCompletion).
     * @returns {Promise} Promise that resolves when all events have been executed.
     */
    async play(onComplete) {
        this._onCompleteCallback = onComplete ?? null;
        this._compileEvents();

        if (this._compiledEvents.length === 0) {
            return Promise.resolve();
        }

        this.executionMode = "auto";
        this.isPlaying = true;
        this.currentEventIndex = 0;

        let lastSpawnEventIndex = -1;
        for (let i = this._compiledEvents.length - 1; i >= 0; i--) {
            if (this._compiledEvents[i] instanceof SpawnEnemyEvent) {
                lastSpawnEventIndex = i;
                break;
            }
        }

        let completionMonitoringStarted = false;

        try {
            for (let i = 0; i < this._compiledEvents.length; i++) {
                if (!this.isPlaying) {
                    break;
                }

                this.currentEventIndex = i;
                this.currentEvent = this._compiledEvents[i];

                await this.currentEvent.execute();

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

        if (!completionMonitoringStarted && this.scriptId) {
            this.startCompletionMonitoring();
        }
    }

    startCompletionMonitoring() {
        if (this.completionCheckInterval) {
            this.scene.time.removeEvent(this.completionCheckInterval);
        }

        this.checkCompletion();

        this.completionCheckInterval = this.scene.time.addEvent({
            delay: 100,
            loop: true,
            callback: () => {
                this.checkCompletion();
            },
        });
    }

    checkCompletion() {
        if (!this.scene.enemyManager) {
            return;
        }

        const allChecksPassed = this.completionChecks.every(check => this.evaluateCompletionCheck(check));

        if (allChecksPassed) {
            if (this.completionDelayTimer) {
                return;
            }

            if (this.completionCheckInterval) {
                this.scene.time.removeEvent(this.completionCheckInterval);
                this.completionCheckInterval = null;
            }

            const runCompletion = () => {
                this.completionDelayTimer = null;
                this.onCompletion();
                this._onCompleteCallback?.(this);
            };

            if (this.delayToComplete > 0) {
                this.completionDelayTimer = this.scene.time.delayedCall(this.delayToComplete, runCompletion);
            } else {
                runCompletion();
            }
        }
    }

    evaluateCompletionCheck(check) {
        switch (check) {
            case "allScriptEnemiesDead":
                return this.scene.enemyManager.areAllScriptEnemiesDead(this.scriptId);

            case "noActiveFireballOnScreen":
                return !this.scene.hasActiveFireballsOnScreen();

            case "allScriptEnemiesDeadMinusBoss": {
                const allScriptEnemies = this.scene.enemyManager.enemies.filter(
                    enemy => enemy.scriptId === this.scriptId && !enemy.isDead
                );
                const nonBossEnemies = allScriptEnemies.filter(enemy => !(enemy instanceof BossEnemy));
                return nonBossEnemies.length === 0;
            }

            case "allEnemiesDead":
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
     * Start executing events in manual mode (requires nextEvent() calls).
     */
    start() {
        this._compileEvents();
        if (this._compiledEvents.length === 0) {
            return;
        }

        this.executionMode = "manual";
        this.currentEventIndex = 0;
        this.currentEvent = this._compiledEvents[this.currentEventIndex];
        this.currentEvent.execute();
    }

    /**
     * Execute the next event in manual mode.
     * @returns {Promise} Promise that resolves when the event completes.
     */
    async nextEvent() {
        if (this.executionMode !== "manual") {
            console.warn("nextEvent() called but execution mode is not 'manual'");
            return Promise.resolve();
        }

        this.currentEventIndex++;
        if (this.currentEventIndex >= this._compiledEvents.length) {
            this.currentEvent = null;
            return Promise.resolve();
        }

        this.currentEvent = this._compiledEvents[this.currentEventIndex];
        return this.currentEvent.execute();
    }

    stop() {
        this.isPlaying = false;
        this.currentEvent = null;

        if (this.completionCheckInterval) {
            this.scene.time.removeEvent(this.completionCheckInterval);
            this.completionCheckInterval = null;
        }

        if (this.completionDelayTimer) {
            this.scene.time.removeEvent(this.completionDelayTimer);
            this.completionDelayTimer = null;
        }

        for (const event of this._compiledEvents) {
            if (event.stop && typeof event.stop === "function") {
                event.stop();
            }
        }
    }

    cleanupHandPointer() {
        if (this.currentEvent instanceof ShowCardSelectorEvent) {
            this.currentEvent.cleanupHandPointer();
        }

        for (const event of this._compiledEvents) {
            if (event instanceof ShowCardSelectorEvent && event.withHandPointer) {
                event.cleanupHandPointer();
            }
        }
    }
}

export default Script;
