import Phaser from "phaser";
import { gameState } from "./game-state.js";
import { UIManager } from "./UIManager.js";
import { InputManager } from "../managers/InputManager.js";
import { EffectsManager } from "./EffectsManager.js";
import { RedBorderManager } from "./fx/RedBorderManager.js";
import { AssetManager } from "../assets.js";
import { BackgroundManager } from "./BackgroundManager.js";
import { screenUtils } from "../utils/screen-utils.js";
import { ImageManager } from "../managers/image-manager.js";
import { ShapeManager } from "../managers/shape-manager.js";
import { TextManager } from "../managers/text-manager.js";
import { soundManager } from "../managers/sound-manager.js";
import { gameConfig } from "../config/game-config.js";
import { StartOnIds } from "../config/enums.js";
import { versionsConfig } from "../config/game-config.js";
import { CardId } from "../config/card-data.js";
import { EnemyManager } from "./enemies/EnemyManager.js";
import { EnemySpawner } from "./enemies/EnemySpawner.js";
import { EnemyPlacementEditor } from "./editor/EnemyPlacementEditor.js";
import { Punko } from "./punko/Punko.js";
import { PlayerHand } from "./ui/PlayerHand.js";
import { BoostersMenu } from "./ui/BoostersMenu.js";
import { CardDragManager } from "./ui/CardDragManager.js";
import { TowerEditor } from "./card-effects/towers/TowerEditor.js";
import { TowersManager } from "./card-effects/towers/TowersManager.js";
import { CardEffectsCoordinator } from "./card-effects/CardEffectsCoordinator.js";
import { GridManager } from "./GridManager.js";
import { CameraTransitionManager } from "./CameraTransitionManager.js";
import { ScriptManager } from "./scripted-events/ScriptManager.js";

import { CameraManager } from "./CameraManager.js";
import { DebugOverlay } from "./debug/DebugOverlay.js";
import { getBackgroundColor } from "../config/skin-config.js";
import { SpineManager } from "../managers/spine-manager.js";
import { eventBus, events } from "./eventBus.js";
import { BossEnemy } from "./enemies/base/BossEnemy.js";
import { GrayscaleShader } from "./fx/shaders/GrayscaleShader.js";
import { TowerCardIds } from "../config/card-data.js";
import { ErrorMessageManager } from "./ui/ErrorMessageManager.js";
import { initRemoteLogger, remoteLog } from "../utils/remote-logger.js";
import { ShowPunkoThunderEvent } from "./scripted-events/events/ShowPunkoThunderEvent.js";
import { ScriptIds } from "../config/enums.js";

// -------------------------------------------------
// Game Scene - Orchestrates all managers
// -------------------------------------------------

export default class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: "GameScene" });

        // Managers
        this.uiManager = null;
        this.inputManager = null;
        this.effectsManager = null;
        this.backgroundManager = null;
        this.enemyManager = null;
        this.enemySpawner = null;
        this.enemyPlacementEditor = null;
        this.redBorderManager = null;
        this.playerHand = null;
        this.boostersMenu = null;
        this.cardDragManager = null;
        this.cameraTransitionManager = null;
        this.gridManager = null;
        this.scriptedEventsManager = null;
        this.cardEffectsCoordinator = null;
        this.towersManager = null;
        this.errorMessageManager = null;
        this.spineManager = null;
        this.shapeManager = null;
        this.textManager = null;
        this.imageManager = null;
        this.assets = null;

        // Tower placement
        this.towerEditor = null; // TowerEditor instance (initialized in create())

        // Game state
        this.isPaused = false;
        this.isGameOver = false;
        this.addXpOnEnemyKilled = false;

        // Flag to ignore the next tap coming from a UI element (e.g. play button)
        this.ignoreNextTapFromUI = false;

        // Attack damage system
        this.attackDamageTimer = 0;
        this.ATTACK_DAMAGE_INTERVAL = 1000; // 1 second between damage ticks
        this.DAMAGE_PER_HIT = 1; // Damage per attacking enemy per interval

        this.debugOverlay = null;
    }

    preload() {
        // Create asset manager and load assets (must be in preload so load runs before create)
        this.assets = new AssetManager(this);
        this.assets.preload();
    }

    async create() {
        // Set up pause/unpause handlers: stop scene update (enemies, etc.) and spine animations
        eventBus.on(events.game.gamePaused, () => {
            this.isPaused = true;
            this.pauseSpineAnimations();
        });
        eventBus.on(events.game.gameUnpaused, () => {
            this.isPaused = false;
            this.resumeSpineAnimations();
        });

        // Reset game state flags to ensure clean start
        this.isPaused = false;
        this.isGameOver = false;

        // Setup camera with skin-specific background color
        this.cameras.main.setBackgroundColor(getBackgroundColor());
        // Configure main camera to fit viewport while maintaining aspect ratio

        // Initialize camera manager (needs to be early)
        this.cameraManager = new CameraManager(this);

        // Initialize camera transition manager (needs cameraManager)
        this.cameraTransitionManager = new CameraTransitionManager(this, this.cameraManager);

        // Initialize managers
        this.inputManager = new InputManager(
            this,
            pointer => this.handleTap(pointer),
            pointer => this.handlePointerDown(pointer),
            pointer => this.handlePointerMove(pointer),
            pointer => this.handlePointerUp(pointer)
        );
        this.effectsManager = new EffectsManager(this);
        this.backgroundManager = new BackgroundManager(this);
        this.enemyManager = new EnemyManager(this);
        this.enemySpawner = new EnemySpawner(this);
        this.cardEffectsCoordinator = new CardEffectsCoordinator(this);
        this.towersManager = new TowersManager(this);
        this.redBorderManager = new RedBorderManager(this);
        this.errorMessageManager = new ErrorMessageManager(this);
        this.uiManager = new UIManager(this);
        this.scriptedEventsManager = new ScriptManager(this);

        this.playerHand = new PlayerHand(this);
        this.boostersMenu = new BoostersMenu(this);

        // Initialize card drag manager
        this.cardDragManager = new CardDragManager(this);

        // Initialize screen utils with current viewport dimensions
        // Use scale manager (not game.config) since config holds the initial values
        // and won't reflect resizes that occurred before a scene restart
        screenUtils.update(this.scale.width, this.scale.height);

        // Store original camera state for reset functionality
        this.cameraManager.storeOriginalState();

        // Initialize managers
        this.spineManager = new SpineManager(this);
        this.shapeManager = new ShapeManager(this);
        this.textManager = new TextManager(this);
        this.imageManager = new ImageManager(this);

        // Create backgrounds (base, fog, and misc fillers)
        this.backgroundManager.create();

        // Setup UI
        this.uiManager.create();
        this.uiManager.updateTapCount(gameState.TAP_GOAL);

        // Initialize grid manager
        this.gridManager = new GridManager(this);

        // Check if we should show grid on start (for debugging)
        if (gameConfig.startOn.id === StartOnIds.grid) {
            this.gridManager.drawGrid();
        }

        // Initialize remote logger (for mobile debugging over WiFi)
        if (gameConfig.remoteLogUrl) {
            initRemoteLogger(gameConfig.remoteLogUrl);
            remoteLog("Game scene created — remote logging active");
        }

        this.debugOverlay = new DebugOverlay(this);

        // Initialize tower editor
        this.towerEditor = new TowerEditor(this);

        // Setup input
        this.inputManager.setup();

        // Unlock sound volume on first tap (keeps all sounds silent until user interacts)
        this.input.once("pointerdown", () => soundManager.unlockVolume());

        // Connect drag cancel callback to card drag manager
        // This handles cases where pointer leaves game, tab loses focus, etc.
        this.inputManager.setDragCancelCallback(() => {
            if (this.cardDragManager) {
                this.cardDragManager.cancelDrag();
            }
        });

        // Layout elements
        this.uiManager.layout();

        this.punko = new Punko(this, this.enemyManager);

        // Create red border alert (initially hidden)
        this.redBorderManager.create();

        this.errorMessageManager.create();

        // Note: Music will start on first user interaction (tap) to comply with browser autoplay policies

        // Start enemy spawning (spawn every 2 seconds)
        // this.enemyManager.start(2000);

        this.cameraManager.updateBaseZoom();

        // Store original camera state AFTER zoom is set (so originalZoom captures the calculated zoom)
        this.cameraManager.storeOriginalState();

        this.scriptedEventsManager.on("scriptComplete", script => this.onScriptComplete(script));

        // Listen for cardUsed event to make enemies walk faster (if enabled)
        eventBus.on(events.cardDragManager.cardUsed, cardId => {
            if (TowerCardIds.includes(cardId)) {
                // Do not walk faster for tower cards
                return;
            }
            const handCardIds = this.playerHand?.getActiveCardIds() ?? [];
            if (handCardIds.includes(CardId.Archer) || handCardIds.includes(CardId.ArcherEvo)) {
                // Do not walk faster when archer or archer evo is in the hand
                return;
            }
            const waslkFasterConfig = versionsConfig.enemiesWalkFasterAfterCardUsed;
            if (waslkFasterConfig) {
                // Get all alive enemies and trigger speed increase with random delay for each
                const aliveEnemies = this.enemyManager.getEnemies().filter(enemy => !enemy.isDead);
                for (const enemy of aliveEnemies) {
                    // For boss enemies, only increase speed if lightning-bolt card was used
                    if (enemy instanceof BossEnemy && cardId !== CardId.LightningBolt) {
                        continue; // Skip this enemy
                    }

                    // Random delay between delayMin and delayMax
                    const delay = waslkFasterConfig.delayMin + Math.random() * (waslkFasterConfig.delayMax - waslkFasterConfig.delayMin);
                    this.time.delayedCall(delay, () => {
                        enemy.increaseSpeed(waslkFasterConfig);
                    });
                }
            }
        });

        if (!this.renderer.renderNodes.hasNode("grayscale")) {
            this.renderer.renderNodes.addNodeConstructor("grayscale", GrayscaleShader);
        }

        // Check if we should show a debug screen on start (for positioning/sizing)
        const startOn = gameConfig.startOn;

        if (startOn.id !== StartOnIds.default) {
            this.isPaused = true;

            switch (startOn.id) {
                case StartOnIds.cardMenu:
                    // Set cards to show all available cards
                    this.playerHand.setCards(startOn.params.cardIds || [CardId.VolleyOfArrows, CardId.Fireball, CardId.LightningBolt]);
                    // Show the menu
                    this.playerHand.show();
                    break;
                case StartOnIds.boostersMenu:
                    // Show boosters menu with same cards as cardMenu
                    this.boostersMenu.show(startOn.params.cardIds || [CardId.VolleyOfArrows, CardId.Archer]);
                    break;
                case StartOnIds.youWin:
                    if (this.uiManager) this.uiManager.showYouWinScreen();
                    break;
                case StartOnIds.win:
                    if (this.uiManager) this.uiManager.showWinScreen();
                    break;
                case StartOnIds.retry:
                    if (this.uiManager) this.uiManager.showRetryScreen();
                    break;
                case StartOnIds.fail:
                    if (this.uiManager) this.uiManager.showFailScreen();
                    break;
                case StartOnIds.rewards:
                    if (this.uiManager) this.uiManager.showRewardsScreen();
                    break;
                case StartOnIds.paused:
                case StartOnIds.grid:
                    // Just stay paused, grid is already drawn above if needed
                    break;
                case StartOnIds.thunderEvent:
                    const showPunkoThunderEvent = new ShowPunkoThunderEvent(this);
                    showPunkoThunderEvent.execute();
                    break;
                case StartOnIds.enemyPlacement:
                    this.enemyPlacementEditor = new EnemyPlacementEditor(this);
                    this.enemyPlacementEditor.start();
                    break;
            }
        } else {
            // Show you win and retry screens for testing
            // this.uiManager.showRetryScreen();
            // this.uiManager.showYouWinScreen();

            // Wait for enemy classes to be pre-loaded before starting script
            await this.enemyManager.preloadPromise;

            // Play initial script with completion callback
            await this.enemySpawner.start();
            await this.scriptedEventsManager.play(gameConfig.startScript);
        }
    }

    update(time, delta) {
        // Begin profiling the update() call
        if (this.debugOverlay) {
            this.debugOverlay.beginUpdateProfile();
        }

        if (this.debugOverlay) {
            this.debugOverlay.update(time, delta);
        }
        if (this.errorMessageManager) {
            this.errorMessageManager.update(delta);
        }

        // Don't update if paused
        if (this.isPaused) {
            if (this.debugOverlay) this.debugOverlay.endUpdateProfile();
            return;
        }

        // Update enemy manager
        if (this.enemyManager) {
            const endEnemies = this.debugOverlay?.beginSubsystem("enemies");
            this.enemyManager.update(delta);
            endEnemies?.();
        }

        // Handle attack damage from enemies (to player and to towers)
        if (this.enemyManager) {
            const endDamage = this.debugOverlay?.beginSubsystem("attackDamage");
            const enemies = this.enemyManager.getEnemies();
            const attackingPlayer = enemies.filter(enemy => enemy.isAttacking && !enemy.blockingTower);
            const attackingTower = enemies.filter(enemy => enemy.blockingTower != null);
            const attackingEnemyCount = attackingPlayer.length + attackingTower.length;

            if (attackingEnemyCount > 0) {
                this.attackDamageTimer += Math.min(25, delta * attackingEnemyCount);
                if (this.attackDamageTimer >= this.ATTACK_DAMAGE_INTERVAL) {
                    // Deal damage to towers (enemies blocked by a tower)
                    const damageByTower = new Map();
                    for (const enemy of attackingTower) {
                        const tower = enemy.blockingTower;
                        if (tower && tower.isActive) {
                            const dmg = (enemy.damagePerHit || 1) + (damageByTower.get(tower) ?? 0);
                            damageByTower.set(tower, dmg);
                        }
                    }
                    damageByTower.forEach((totalDamage, tower) => {
                        tower.takeDamage(totalDamage);
                    });

                    // Deal damage to player (enemies at attack line, not blocked by tower)
                    const totalPlayerDamage = attackingPlayer.reduce((sum, enemy) => sum + (enemy.damagePerHit || 1), 0);
                    if (totalPlayerDamage > 0) {
                        gameState.takeDamage(totalPlayerDamage);

                        // Play base damage sound
                        soundManager.playRandomSound([
                            "sfx/033_base_dmg_fx-001",
                            "sfx/034_base_dmg_fx-002",
                            "sfx/035_base_dmg_fx-003",
                            "sfx/036_base_dmg_fx-004",
                        ]);

                        // Update health meter
                        if (this.uiManager) {
                            const healthPercentage = gameState.getHealthPercentage();
                            this.uiManager.setHealth(healthPercentage, true);
                        }

                        // Check if health reached 0 - game over
                        if (!this.isGameOver && gameState.health <= 0) {
                            this.isGameOver = true;
                            this.isPaused = true;

                            // Stop mana recharging when game ends
                            if (this.uiManager) {
                                this.uiManager.stopManaRecharging();
                            }

                            // Hide health meter immediately
                            if (this.uiManager) {
                                this.uiManager.hideHealthMeter();
                            }

                            // Clean up hand pointer if it's showing
                            this.scriptedEventsManager.cleanupHandPointer();

                            // Play die animation
                            if (this.punko) {
                                this.punko.playDieAnimation();
                            }

                            // Show FAIL screen
                            if (this.uiManager) {
                                this.uiManager.showFailScreen();
                            }

                            // Show retry screen after 1 second (only if play now button is not enabled)
                            if (!versionsConfig.showPlayNowInFailScreen && !versionsConfig.showRetryInFailScreen) {
                                this.time.delayedCall(2300, () => {
                                    if (this.uiManager) {
                                        this.uiManager.hideFailScreen();
                                        this.uiManager.showRetryScreen();
                                    }
                                });
                            }
                        }

                        // Flash graveyardBase and bottomContainer to show player is being hit
                        if (this.backgroundManager) {
                            this.backgroundManager.flashRed();
                        }
                        if (this.uiManager && this.uiManager.bottomContainer) {
                            this.uiManager.bottomContainer.flashRed();
                        }
                    }

                    // Reset timer
                    this.attackDamageTimer = 0;
                }
            } else {
                // Reset timer when no enemies are attacking
                this.attackDamageTimer = 0;
            }
            endDamage?.();
        }

        // Update Punko (handles shooting and projectiles)
        if (this.punko) {
            const endPunko = this.debugOverlay?.beginSubsystem("punko");
            this.punko.update(delta);
            endPunko?.();
        }

        // Update all towers (handles shooting and arrows)
        if (this.towersManager) {
            const endTowers = this.debugOverlay?.beginSubsystem("towers");
            this.towersManager.update(delta);
            endTowers?.();
        }

        // Update all card effects (fireballs, lightning bolts, volley of arrows)
        if (this.cardEffectsCoordinator) {
            const endEffects = this.debugOverlay?.beginSubsystem("cardEffects");
            this.cardEffectsCoordinator.update(delta);
            endEffects?.();
        }

        // Update player hand (handles card cooldown reveal)
        if (this.playerHand) {
            const endHand = this.debugOverlay?.beginSubsystem("playerHand");
            this.playerHand.update(delta);
            endHand?.();
        }

        // End profiling the update() call
        if (this.debugOverlay) {
            this.debugOverlay.endUpdateProfile();
        }
    }

    handlePointerDown(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handlePointerDown(pointer)) return;
        }
    }

    handlePointerMove(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handlePointerMove(pointer)) return;
        }
        // Delegate card dragging to card drag manager
        if (this.cardDragManager) {
            this.cardDragManager.handlePointerMove(pointer);
        }
    }

    handlePointerUp(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handlePointerUp(pointer)) return;
        }
        // If a UI element (like the play button) requested to ignore this tap,
        // skip all game tap behavior.
        if (this.ignoreNextTapFromUI) {
            this.ignoreNextTapFromUI = false;
            return;
        }

        // Delegate card dragging to card drag manager
        this.cardDragManager.handlePointerUp(pointer);
    }

    handleTap(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handleTap(pointer)) return;
        }
        // If a UI element (like the play button) requested to ignore this tap,
        // skip all game tap behavior.
        if (this.ignoreNextTapFromUI) {
            this.ignoreNextTapFromUI = false;
            return;
        }

        // Start music on first tap (browser autoplay policy requires user gesture)
        soundManager.playMusic();

        // Play tap sound
        soundManager.playSound("sfx/013_tap");

        // DEBUG: Spawn lightning bolt on every click for testing
        // const targetDesignX = pointer.worldX ?? pointer.x;
        // const targetDesignY = pointer.worldY ?? pointer.y;
        // const lightningBolt = new LightningBolt(this, targetDesignX, targetDesignY, this.enemyManager);
        // lightningBolt.create();
        // this.cardEffectsCoordinator.addLightningBolt(lightningBolt);

        // Handle click-to-zoom toggle
        // this.cameraTransitionManager.toggleZoomOnClick(designX, designY);

        // Spawn enemy at clicked position with pop animation
        // this.enemyManager.spawnEnemyAtPosition(designX, designY, null, true);

        // Note: Tower placement is now handled in handlePointerUp, not here

        // Spawn visual effect
        this.effectsManager.spawnRipple(pointer.worldX ?? pointer.x, pointer.worldY ?? pointer.y);

        // Update game state
        if (!gameState.incrementTap()) {
            return; // Already complete
        }

        const remaining = gameState.getRemainingTaps();

        if (remaining > 0) {
            this.uiManager.updateTapCount(remaining);
        } else {
            gameState.markComplete();
            this.uiManager.showWinMessage();
            this.uiManager.showCongratulations();
            this.uiManager.showVictoryMessage();
        }
    }

    /**
     * Called when an enemy is killed
     * @param {Enemy} enemy - The enemy that was killed
     */
    onEnemyKilled(enemy) {
        // Play zombie death sound (throttled to max once per 200ms)
        soundManager.playRandomSound(["sfx/048_creep_dies1", "sfx/049_creep_dies2"], {}, 200);

        // Increment kills meter
        if (this.uiManager && this.uiManager.incrementKills) {
            this.uiManager.incrementKills();
        }

        if (!this.addXpOnEnemyKilled) {
            return;
        }

        // Get XP value from the enemy
        const xpGained = enemy.xpValue || 0;

        // Add XP to player state
        if (xpGained > 0) {
            const leveledUp = gameState.addXP(xpGained);

            // Update level meter with new XP values
            if (this.uiManager && this.uiManager.levelMeter) {
                const xpForNextLevel = gameState.xpForNextLevel(gameState.level);
                this.uiManager.levelMeter.updateFromXP(
                    gameState.currentXP,
                    xpForNextLevel,
                    gameState.level,
                    true // animate
                );
            }
        }
    }

    onViewportSizeChanged(width, height) {
        // Update screen utils with new viewport dimensions (for UI elements)
        screenUtils.update(width, height);

        // Update camera zoom to fit new viewport size
        this.cameraManager.updateBaseZoom();

        // Update grid manager with new dimensions
        if (this.gridManager) {
            this.gridManager.layout();
        }

        // Update UI images through ImageManager
        this.imageManager.layout();

        // Update UI shapes through ShapeManager
        this.shapeManager.layout();

        // Update UI
        this.uiManager.layout();

        // Update red border manager
        if (this.redBorderManager) {
            this.redBorderManager.layout();
        }
    }

    /**
     * Show the red border with fade in and pulsing animation
     * @param {number} duration - Fade in duration in ms (default: 500)
     */
    showRedBorder() {
        if (this.redBorderManager) {
            this.redBorderManager.show();
        }
    }

    /**
     * Hide the red border with fade out
     * @param {number} duration - Fade out duration in ms (default: 500)
     */
    hideRedBorder(duration = 500) {
        if (this.redBorderManager) {
            this.redBorderManager.hide(duration);
        }
    }

    hasActiveFireballsOnScreen() {
        if (!this.cardEffectsCoordinator) {
            return false;
        }
        return this.cardEffectsCoordinator.hasActiveFireballsOnScreen();
    }

    /**
     * Pause all spine animations in the game
     */
    pauseSpineAnimations() {
        // Pause all enemy spine animations
        if (this.enemyManager) {
            const enemies = this.enemyManager.getEnemies();
            enemies.forEach(enemy => {
                if (enemy.sprite && enemy.sprite.animationState) {
                    enemy.sprite.animationState.timeScale = 0;
                }
                // Some enemies (like BossEnemy) also have whiteSprite
                if (enemy.whiteSprite && enemy.whiteSprite.animationState) {
                    enemy.whiteSprite.animationState.timeScale = 0;
                }
            });
        }

        // Pause Punko's spine animation
        if (this.punko && this.punko.spineObject && this.punko.spineObject.animationState) {
            this.punko.spineObject.animationState.timeScale = 0;
        }

        // Pause all tower spine animations
        if (this.towersManager) {
            this.towersManager.getTowers().forEach(tower => {
                if (tower.spineObject && tower.spineObject.animationState) {
                    tower.spineObject.animationState.timeScale = 0;
                }
            });
        }

        // Pause all card effect spine animations
        if (this.cardEffectsCoordinator) {
            this.cardEffectsCoordinator.pauseSpineAnimations();
        }
    }

    /**
     * Resume all spine animations in the game
     */
    resumeSpineAnimations() {
        // Resume all enemy spine animations
        if (this.enemyManager) {
            const enemies = this.enemyManager.getEnemies();
            enemies.forEach(enemy => {
                if (enemy.sprite && enemy.sprite.animationState) {
                    enemy.sprite.animationState.timeScale = 1;
                }
                // Some enemies (like BossEnemy) also have whiteSprite
                if (enemy.whiteSprite && enemy.whiteSprite.animationState) {
                    enemy.whiteSprite.animationState.timeScale = 1;
                }
            });
        }

        // Resume Punko's spine animation
        if (this.punko && this.punko.spineObject && this.punko.spineObject.animationState) {
            this.punko.spineObject.animationState.timeScale = 1;
        }

        // Resume all tower spine animations
        if (this.towersManager) {
            this.towersManager.getTowers().forEach(tower => {
                if (tower.spineObject && tower.spineObject.animationState) {
                    tower.spineObject.animationState.timeScale = 1;
                }
            });
        }

        // Resume all card effect spine animations
        if (this.cardEffectsCoordinator) {
            this.cardEffectsCoordinator.resumeSpineAnimations();
        }
    }

    async onGameComplete() {
        // Stop mana recharging when game ends
        if (this.uiManager) {
            this.uiManager.stopManaRecharging();
        }

        // Clean up hand pointer if it's showing
        this.scriptedEventsManager.cleanupHandPointer();

        // Play level_up animation on Punko
        if (this.punko) {
            this.time.delayedCall(4100, () => {
                this.punko.playLevelUpAnimation();
            });
        }

        // Show YOU WIN! screen after delay
        this.time.delayedCall(4600, () => {
            if (this.uiManager) {
                // Check if we should show rewards screen first
                if (versionsConfig.showRewardsAtEnd) {
                    // Show rewards screen first
                    this.uiManager.showRewardsScreen();

                    // Play now button no longer hides the rewards screen - it stays visible
                } else {
                    // Original flow: show win screen directly
                    this.uiManager.showWinScreen();

                    // After win screen, show you win screen (only if play now button is not enabled)
                    if (!versionsConfig.showPlayNowInWinScreen) {
                        this.time.delayedCall(2500, () => {
                            this.uiManager.hideWinScreen();
                            this.uiManager.showYouWinScreen();
                        });
                    }
                }
            }
        });
    }
}
