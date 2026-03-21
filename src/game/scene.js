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
import { EnemyManager } from "./enemies/EnemyManager.js";
import { EnemySpawner } from "./enemies/EnemySpawner.js";
import { EnemyPlacementEditor } from "./editor/EnemyPlacementEditor.js";
import { Punko } from "./punko/Punko.js";
import { BoostersMenu } from "./ui/BoostersMenu.js";
import { CardEffectsCoordinator } from "./card-effects/CardEffectsCoordinator.js";
import { CameraTransitionManager } from "./CameraTransitionManager.js";
import { CameraManager } from "./CameraManager.js";
import { DebugOverlay } from "./debug/DebugOverlay.js";
import { getBackgroundColor } from "../config/skin-config.js";
import { SpineManager } from "../managers/spine-manager.js";
import { eventBus, events } from "./eventBus.js";
import { ErrorMessageManager } from "./ui/ErrorMessageManager.js";
import { initRemoteLogger, remoteLog } from "../utils/remote-logger.js";
import { cardData } from "../config/card-data.js";
import { WORLD_DEPTH } from "../config/depth-config.js";
import { getNearestIntersectionOnSegment, getRectangleSegments } from "../utils/line-intersections.js";

const AIM_TOP_LIMIT_Y = 100;

// -------------------------------------------------
// Game Scene - Orchestrates all managers
// -------------------------------------------------

export default class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: "GameScene" });
        this.BOOSTERS_MENU_LEVEL_UP_DELAY_MS = 800;

        // Managers
        this.uiManager = null;
        this.inputManager = null;
        this.effectsManager = null;
        this.backgroundManager = null;
        this.enemyManager = null;
        this.enemySpawner = null;
        this.enemyPlacementEditor = null;
        this.redBorderManager = null;
        this.boostersMenu = null;
        this.cameraTransitionManager = null;
        this.cardEffectsCoordinator = null;
        this.errorMessageManager = null;
        this.spineManager = null;
        this.shapeManager = null;
        this.textManager = null;
        this.imageManager = null;
        this.assets = null;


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
        this.debugCenterLine = null;
        this.startDragHandPointer = null;
        this.startDragLeftArrow = null;
        this.startDragRightArrow = null;
        this.startDragTutorialCompleted = false;
        this.awaitingFirstInteractionToStartGame = false;
        this.pendingBoostersMenuOpenEvent = null;
        this.isAiming = false;
        this.aimLineGraphics = null;
        this.aimDebugBlockers = [];
        this.aimDebugBlockerShapes = [];
        this.aimTopLimitY = AIM_TOP_LIMIT_Y;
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
        eventBus.on(events.boostersMenu.closed, () => {
            this.punko?.onBoostersMenuClosed?.();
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
        // this.redBorderManager = new RedBorderManager(this);
        this.errorMessageManager = new ErrorMessageManager(this);
        this.uiManager = new UIManager(this);

        this.boostersMenu = new BoostersMenu(this);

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

        // Layer for enemies: y-sorted so lower-on-screen enemies render on top
        this.enemyLayer = this.add.layer();
        this.enemyLayer.setDepth(WORLD_DEPTH.ENEMY_LAYER);

        // Setup UI
        this.uiManager.create();

        // Initialize remote logger (for mobile debugging over WiFi)
        if (gameConfig.remoteLogUrl) {
            initRemoteLogger(gameConfig.remoteLogUrl);
            remoteLog("Game scene created — remote logging active");
        }

        this.debugOverlay = new DebugOverlay(this);
        // this.createDebugCenterLine();

        // Setup input
        this.inputManager.setup();
        this.inputManager.setDragCancelCallback(() => this.stopAiming());

        // Initialize audio on first user gesture to satisfy browser autoplay policy.
        // This runs regardless of game/UI tap routing so music starts reliably on first touch.
        this.input.once("pointerdown", () => {
            soundManager.unlockVolume();
            if (!soundManager.musicStarted) {
                soundManager.playCrossfadeMusic("sfx/music-1", { fadeMs: 2000, offsetMs: 2000 * 0.92, volume: 0.2, rate: 0.92 });
                //soundManager.playCrossfadeMusic("sfx/music-2", { fadeMs: 2000, volume: 0.3, rate: 0.92 });
            }
            this.resumeGameAfterFirstInteractionIfNeeded();
        });

        // Layout elements
        this.uiManager.layout();

        this.punko = new Punko(this, this.enemyManager);
        this.createAimSystem();

        // Create red border alert (initially hidden)
        // this.redBorderManager.create();

        this.errorMessageManager.create();

        // Note: Music will start on first user interaction (tap) to comply with browser autoplay policies

        // Start enemy spawning (spawn every 2 seconds)
        // this.enemyManager.start(2000);

        this.cameraManager.updateBaseZoom();

        // Store original camera state AFTER zoom is set (so originalZoom captures the calculated zoom)
        this.cameraManager.storeOriginalState();

        // Check if we should show a debug screen on start (for positioning/sizing)
        const startOn = gameConfig.startOn;

        if (startOn.id !== StartOnIds.default) {
            this.isPaused = true;

            switch (startOn.id) {
                case StartOnIds.cardMenu:
                case StartOnIds.boostersMenu:
                    this.boostersMenu.show(startOn.params?.cardIds ?? null, { treasurePick: true });
                    break;
                case StartOnIds.fail:
                    if (this.uiManager) this.uiManager.showFailScreen();
                    break;
                case StartOnIds.paused:
                    // Just stay paused, grid is already drawn above if needed
                    break;
                case StartOnIds.enemyPlacement:
                    this.enemyPlacementEditor = new EnemyPlacementEditor(this);
                    this.enemyPlacementEditor.start();
                    break;
            }
        } else {
            // Wait for enemy classes to be pre-loaded before game start flow
            await this.enemyManager.preloadPromise;

            // Start enemies and show drag tutorial on startup.
            await this.enemySpawner.start();
            if (!gameConfig.disablePunkoMovement) {
                this.startPunkoDragTutorial();
            } else {
                this.completePunkoDragTutorial();
            }
            this.pauseGameUntilFirstInteraction();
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

        // Handle attack damage from enemies (to player)
        if (this.enemyManager) {
            const endDamage = this.debugOverlay?.beginSubsystem("attackDamage");
            const enemies = this.enemyManager.getEnemies();
            const attackingPlayer = enemies.filter(enemy => enemy.isAttacking);
            const attackingEnemyCount = attackingPlayer.length;

            if (attackingEnemyCount > 0) {
                this.attackDamageTimer += Math.min(25, delta * attackingEnemyCount);
                if (this.attackDamageTimer >= this.ATTACK_DAMAGE_INTERVAL) {
                    // Deal damage to player (enemies at attack line)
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
                            this.clearPendingBoostersMenuOpen();
                            this.isPaused = true;

                            // Stop mana recharging when game ends
                            if (this.uiManager) {
                                this.uiManager.stopManaRecharging();
                            }

                            // Hide health meter immediately
                            if (this.uiManager) {
                                this.uiManager.hideHealthMeter();
                            }

                            // Clean up boosters menu hand pointer if it's showing
                            this.boostersMenu?.cleanupHandPointer();
                            this.cleanupStartDragTutorialPointer();

                            // Play die animation
                            if (this.punko) {
                                this.punko.playDieAnimation();
                            }

                            // Show FAIL screen
                            if (this.uiManager) {
                                this.uiManager.showFailScreen();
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

        // Update all card effects
        if (this.cardEffectsCoordinator) {
            const endEffects = this.debugOverlay?.beginSubsystem("cardEffects");
            this.cardEffectsCoordinator.update(delta);
            endEffects?.();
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
        if (this.ignoreNextTapFromUI) {
            return;
        }
        if (!this.punko || !this.isPlayerInteractionAllowed()) {
            return;
        }
        this.startAiming(pointer);
    }

    handlePointerMove(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handlePointerMove(pointer)) return;
        } else if (this.punko && this.isPlayerInteractionAllowed() && !gameConfig.disablePunkoMovement) {
            const targetX = pointer.worldX ?? pointer.x;
            const beforeX = this.punko.getPosition().x;
            this.punko.setX(targetX);
            const afterX = this.punko.getPosition().x;
            if (!this.startDragTutorialCompleted && Math.abs(afterX - beforeX) > 0.5) {
                this.completePunkoDragTutorial();
            }
        }
        if (this.isAiming) {
            this.updateAimLine(pointer);
        }
    }

    handlePointerUp(pointer) {
        if (gameConfig.startOn.id === StartOnIds.enemyPlacement && this.enemyPlacementEditor) {
            if (this.enemyPlacementEditor.handlePointerUp(pointer)) return;
        }
        this.stopAiming();
        // If a UI element (like the play button) requested to ignore this tap,
        // skip all game tap behavior.
        if (this.ignoreNextTapFromUI) {
            this.ignoreNextTapFromUI = false;
            return;
        }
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

        // Note: Tower placement is now handled in handlePointerUp, not here

        // Spawn visual effect
        this.effectsManager.spawnRipple(pointer.worldX ?? pointer.x, pointer.worldY ?? pointer.y);
    }

    createAimSystem() {
        this.aimLineGraphics = this.add.graphics();
        this.aimLineGraphics.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS + 2);
        this.createAimDebugBlockers();
    }

    createAimDebugBlockers() {
        this.aimDebugBlockers = [
            { x: 56, y: 248, width: 92, height: 34 },
            { x: 208, y: 176, width: 96, height: 42 },
        ];

        this.aimDebugBlockerShapes = this.aimDebugBlockers.map((blocker) => {
            const shape = this.shapeManager.addRectangle({
                x: blocker.x + blocker.width / 2,
                y: blocker.y + blocker.height / 2,
                width: blocker.width,
                height: blocker.height,
                fillColor: 0x3fc5ff,
                fillAlpha: 0.2,
                depth: WORLD_DEPTH.PUNKO,
            });
            if (typeof shape.setStrokeStyle === "function") {
                shape.setStrokeStyle(2, 0x3fc5ff, 0.85);
            }
            return shape;
        });
    }

    getAimBlockingSegments() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const topLimitY = this.aimTopLimitY;
        const segments = [
            { start: { x: 0, y: topLimitY }, end: { x: width, y: topLimitY } }, // top (limited)
            { start: { x: 0, y: topLimitY }, end: { x: 0, y: height } }, // left
            { start: { x: width, y: topLimitY }, end: { x: width, y: height } }, // right
        ];

        for (const blocker of this.aimDebugBlockers) {
            segments.push(...getRectangleSegments(blocker));
        }

        return segments;
    }

    startAiming(pointer) {
        const baseY = 560 + gameConfig.baseAreaOffsetY;
        const pointerY = pointer.worldY ?? pointer.y;
        if (pointerY >= baseY) {
            this.stopAiming();
            return;
        }
        this.isAiming = true;
        this.updateAimLine(pointer);
    }

    stopAiming() {
        this.isAiming = false;
        this.aimLineGraphics?.clear();
    }

    updateAimLine(pointer) {
        if (!this.aimLineGraphics || !this.punko) {
            return;
        }

        const origin = this.punko.getPosition();
        const pointerX = pointer.worldX ?? pointer.x;
        const pointerY = pointer.worldY ?? pointer.y;
        const baseY = 560 + gameConfig.baseAreaOffsetY;
        if (pointerY >= baseY) {
            this.aimLineGraphics.clear();
            return;
        }
        const endPoint = this.computeAimEndPoint(origin, { x: pointerX, y: pointerY });
        this.drawAimLine(origin, endPoint);
    }

    computeAimEndPoint(origin, target) {
        const clampedTargetY = Math.max(this.aimTopLimitY, Math.min(target.y, origin.y - 1));
        const dx = target.x - origin.x;
        const dy = clampedTargetY - origin.y;
        const length = Math.hypot(dx, dy);
        if (length < 0.001) {
            return { x: origin.x, y: origin.y };
        }

        const directionX = dx / length;
        const directionY = dy / length;
        const rayDistance = Math.max(screenUtils.getDesignWidth(), screenUtils.getDesignHeight()) * 3;
        const farPoint = {
            x: origin.x + directionX * rayDistance,
            y: origin.y + directionY * rayDistance,
        };

        const hit = getNearestIntersectionOnSegment(origin, farPoint, this.getAimBlockingSegments());
        if (hit) {
            return { x: hit.x, y: hit.y };
        }

        return farPoint;
    }

    drawAimLine(start, end) {
        if (!this.aimLineGraphics) return;
        this.aimLineGraphics.clear();
        this.aimLineGraphics.lineStyle(3, 0x72f4ff, 0.95);
        this.aimLineGraphics.beginPath();
        this.aimLineGraphics.moveTo(start.x, start.y);
        this.aimLineGraphics.lineTo(end.x, end.y);
        this.aimLineGraphics.strokePath();
        this.aimLineGraphics.fillStyle(0x72f4ff, 1);
        this.aimLineGraphics.fillCircle(end.x, end.y, 4);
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
        if (this.punko && this.punko.onZombieKilled) {
            const progressCompleted = this.punko.onZombieKilled();
            if (progressCompleted) {
                this.scheduleBoostersMenuOpenAfterLevelUp();
            }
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

    showBoostersMenuIfEligible() {
        this.clearPendingBoostersMenuOpen();
        if (this.isGameOver || !this.boostersMenu || this.boostersMenu.isVisible) {
            return false;
        }
        const allCardsOwnedAndMaxed = Object.keys(cardData).every(
            id => gameState.inventoryCardIds.includes(id) && gameState.isCardAtMaxLevel(id)
        );
        if (!allCardsOwnedAndMaxed) {
            this.completePunkoDragTutorial();
            this.boostersMenu.show(null, { treasurePick: true });
            return true;
        }
        return false;
    }

    scheduleBoostersMenuOpenAfterLevelUp() {
        if (this.pendingBoostersMenuOpenEvent || this.isGameOver) {
            return;
        }

        this.pendingBoostersMenuOpenEvent = this.time.delayedCall(
            this.BOOSTERS_MENU_LEVEL_UP_DELAY_MS,
            () => {
                this.pendingBoostersMenuOpenEvent = null;
                const opened = this.showBoostersMenuIfEligible();
                if (!opened) {
                    // If boosters cannot open (e.g. all cards maxed), do not leave bar stuck at full.
                    this.punko?.onBoostersMenuClosed?.();
                }
            }
        );
    }

    clearPendingBoostersMenuOpen() {
        if (!this.pendingBoostersMenuOpenEvent) {
            return;
        }
        this.pendingBoostersMenuOpenEvent.remove(false);
        this.pendingBoostersMenuOpenEvent = null;
    }

    startPunkoDragTutorial() {
        if (this.startDragTutorialCompleted || this.startDragHandPointer) {
            return;
        }

        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY() + 100;
        const swipeDistance = Math.min(180, screenUtils.getDesignWidth() * 0.25);
        const rightX = centerX + swipeDistance;
        const leftX = centerX - swipeDistance;

        this.startDragHandPointer = this.imageManager.addImageWithConfig({
            assetKey: "ui/hand-pointer",
            x: rightX,
            y: centerY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PUNKO_KILL_PROGRESS + 1,
            scale: 0.7,
        });
        if (!this.startDragHandPointer) {
            return;
        }

        const punkoPosition = this.punko?.getPosition?.() ?? { x: centerX, y: centerY };
        const arrowOffsetX = Math.min(120, Math.max(70, swipeDistance * 0.6));
        const arrowY = punkoPosition.y - 20;
        const arrowScale = 0.25;

        this.startDragLeftArrow = this.imageManager.addImageWithConfig({
            assetKey: "ui/red-arrow",
            x: punkoPosition.x - arrowOffsetX,
            y: arrowY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PUNKO_KILL_PROGRESS + 1,
            scale: arrowScale,
        });
        this.startDragRightArrow = this.imageManager.addImageWithConfig({
            assetKey: "ui/red-arrow",
            x: punkoPosition.x + arrowOffsetX,
            y: arrowY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.PUNKO_KILL_PROGRESS + 1,
            scale: arrowScale,
        });
        this.startDragRightArrow?.setFlipX(false);
        this.startDragLeftArrow?.setFlipX(true);

        const loopSwipe = () => {
            if (this.startDragTutorialCompleted || !this.startDragHandPointer) {
                return;
            }

            this.startDragHandPointer.setVisible(true);
            this.startDragHandPointer.setAlpha(1);
            this.startDragHandPointer.x = rightX;

            this.tweens.add({
                targets: this.startDragHandPointer,
                x: leftX,
                duration: 900,
                ease: "Sine.easeInOut",
                onComplete: () => {
                    if (this.startDragTutorialCompleted || !this.startDragHandPointer) {
                        return;
                    }
                    this.startDragHandPointer.setVisible(false);
                    this.time.delayedCall(180, () => {
                        if (this.startDragTutorialCompleted || !this.startDragHandPointer) {
                            return;
                        }
                        this.startDragHandPointer.x = rightX;
                        this.startDragHandPointer.setVisible(true);
                        loopSwipe();
                    });
                },
            });
        };

        loopSwipe();
    }

    pauseGameUntilFirstInteraction() {
        this.awaitingFirstInteractionToStartGame = true;
        this.isPaused = true;
        eventBus.emit(events.game.gamePaused);
    }

    resumeGameAfterFirstInteractionIfNeeded() {
        if (!this.awaitingFirstInteractionToStartGame) {
            return;
        }
        this.awaitingFirstInteractionToStartGame = false;
        if (this.isGameOver) {
            return;
        }
        if (this.boostersMenu?.isVisible) {
            return;
        }
        this.isPaused = false;
        eventBus.emit(events.game.gameUnpaused);
    }

    completePunkoDragTutorial() {
        if (this.startDragTutorialCompleted) {
            return;
        }
        this.startDragTutorialCompleted = true;
        this.cleanupStartDragTutorialPointer();
    }

    cleanupStartDragTutorialPointer() {
        if (this.startDragHandPointer) {
            this.tweens.killTweensOf(this.startDragHandPointer);
            this.imageManager?.destroyImage(this.startDragHandPointer);
            this.startDragHandPointer = null;
        }
        if (this.startDragLeftArrow) {
            this.imageManager?.destroyImage(this.startDragLeftArrow);
            this.startDragLeftArrow = null;
        }
        if (this.startDragRightArrow) {
            this.imageManager?.destroyImage(this.startDragRightArrow);
            this.startDragRightArrow = null;
        }
    }

    onViewportSizeChanged(width, height) {
        // Update screen utils with new viewport dimensions (for UI elements)
        screenUtils.update(width, height);

        // Update camera zoom to fit new viewport size
        this.cameraManager.updateBaseZoom();

        // Update UI images through ImageManager
        this.imageManager.layout();

        // Update UI shapes through ShapeManager
        this.shapeManager.layout();

        // Update UI
        this.uiManager.layout();

        this.layoutDebugCenterLine();
    }

    createDebugCenterLine() {
        const centerY = screenUtils.getDesignCenterY();
        const width = screenUtils.getDesignWidth();
        this.debugCenterLine = this.add.line(
            0,
            0,
            0,
            centerY,
            width,
            centerY,
            0x00ff88,
            0.9
        );
        this.debugCenterLine.setLineWidth(2, 2);
        this.debugCenterLine.setDepth(9999);
    }

    layoutDebugCenterLine() {
        if (!this.debugCenterLine) {
            return;
        }
        const centerY = screenUtils.getDesignCenterY();
        const width = screenUtils.getDesignWidth();
        this.debugCenterLine.setTo(0, centerY, width, centerY);
    }

    /**
     * Show the red border with fade in and pulsing animation
     * @param {number} duration - Fade in duration in ms (default: 500)
     */
    // showRedBorder() {
    //     if (this.redBorderManager) {
    //         this.redBorderManager.show();
    //     }
    // }

    /**
     * Hide the red border with fade out
     * @param {number} duration - Fade out duration in ms (default: 500)
     */
    // hideRedBorder(duration = 500) {
    //     if (this.redBorderManager) {
    //         this.redBorderManager.hide(duration);
    //     }
    // }

    hasActiveFireballsOnScreen() {
        if (!this.cardEffectsCoordinator) {
            return false;
        }
        return this.cardEffectsCoordinator.hasActiveFireballsOnScreen();
    }

    isPlayerInteractionAllowed() {
        if (this.isGameOver) {
            return false;
        }
        if (this.isPaused) {
            return false;
        }
        return this.boostersMenu?.isVisible !== true;
    }

    /**
     * Pause all spine animations in the game
     */
    pauseSpineAnimations() {
        // Pause all enemy spine animations
        if (this.enemyManager) {
            const enemies = this.enemyManager.getEnemies();
            enemies.forEach(enemy => {
                if (enemy.spine && enemy.spine.animationState) {
                    enemy.spine.animationState.timeScale = 0;
                }
            });
        }

        // Pause Punko's spine animation
        if (this.punko && this.punko.spine && this.punko.spine.animationState) {
            this.punko.spine.animationState.timeScale = 0;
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
                if (enemy.spine && enemy.spine.animationState) {
                    enemy.spine.animationState.timeScale = 1;
                }
            });
        }

        // Resume Punko's spine animation
        if (this.punko && this.punko.spine && this.punko.spine.animationState) {
            this.punko.spine.animationState.timeScale = 1;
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

        // Clean up boosters menu hand pointer if it's showing
        this.boostersMenu?.cleanupHandPointer();
        this.cleanupStartDragTutorialPointer();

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
