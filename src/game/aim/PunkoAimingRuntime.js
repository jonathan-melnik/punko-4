import Phaser from "phaser";
import { gameConfig } from "../../config/game-config.js";
import { getCardLevelConfig } from "../../config/card-data.js";
import { WORLD_DEPTH } from "../../config/depth-config.js";
import { screenUtils } from "../../utils/screen-utils.js";
import { getNearestIntersectionOnBodies, intersectLineSegments } from "../../utils/line-intersections.js";
import { eventBus, events } from "../events/eventBus.js";
import { gameState } from "../game-state.js";
import { BlockerManager } from "./BlockerManager.js";
import { UniformProjectileTrail } from "../fx/UniformProjectileTrail.js";
import { RazorCompanion } from "../companions/RazorCompanion.js";
import { JackCompanion } from "../companions/JackCompanion.js";
import { CardId } from "../../config/enums.js";
import { soundManager } from "../../managers/sound-manager.js";
import { openStoreLink } from "../../utils/browser-utils.js";

const AIM_TOP_LIMIT_Y = 60;
const PUNKO_BASE_DESIGN_Y = 530;
const LINE_START_OFFSET_Y = -35;
const AIM_BALL_RADIUS = 4;
const AIM_BALL_SPEED_PX_PER_SEC = 540;
const AIM_BALL_SPEED_GAIN_PER_BOUNCE = 0.1;
const AIM_BALL_BOUNCES_TO_MAX_EFFECT = 10;
const AIM_BALL_MAX_BOUNCES = 10;
const AIM_BALL_COLOR_START = 0xffffff;
const AIM_BALL_COLOR_END = 0xff0000;
const AIM_BALL_ALPHA = 0.95;
const AIM_BALL_TRAIL_WIDTH = AIM_BALL_RADIUS * 2;
const AIM_BALL_TRAIL_MAX_LENGTH_PX = 32;
const AIM_BURST_SHOT_INTERVAL_MS = 90;
const BALLS_BOMB_BURST_COUNT = 9;
const BALLS_BOMB_ANGLE_STEP_DEGREES = 40;
const BOUNCE_POSITION_EPSILON = 0.5;
/** Extra margin beyond design bounds so balls are clearly off-screen before removal. */
const AIM_BALL_OFFSCREEN_MARGIN_PX = 8;
/** Kill balls stuck in endless bounce loops. */
const AIM_BALL_MAX_LIFETIME_MS = 4_000;
/** `playNormalTurnOffEffect` scale for idle-timeout removal; prizes use implicit spine scale (1). */
const AIM_BALL_IDLE_TIMEOUT_TURN_OFF_EFFECT_SCALE = 0.5;
/** Push bounce VFX along resolved collision normal so it sits outside solids. */
const ZOMBIE_BREAKER_BOUNCE_EFFECT_OFFSET_PX = 2;
const ZOMBIE_BREAKER_BOUNCE_EFFECT_SCALE = 0.6;
/** Extra radians added to normal angle for `hit` VFX (`setRotation`). */
const ZOMBIE_BREAKER_HIT_ROTATION_OFFSET_RAD = -Math.PI / 2;
const COLLISION_NORMAL_EPS = 1e-5;
const MAX_COLLISIONS_PER_UPDATE = 4;
const RAZOR_SLOT_OFFSET_X = 100;
const RAZOR_SLOT_Y = 557;
const RAZOR_MISSILE_DAMAGE = 2;
const JACK_SHOT_DAMAGE = 1;
const DEFAULT_AIM_BALL_HIT_DAMAGE = 1;
const FIREBALL_AIM_BALL_HIT_DAMAGE = 2;
const FIREBALL_SPINE_SKELETON_KEY = "fire-ball-data";
const FIREBALL_SPINE_ANIMATION = "idle";
const FIREBALL_SPINE_SKIN = "Normal";
const FIREBALL_SPINE_SCALE = 0.2;
const FIREBALL_SPINE_DEPTH_OFFSET = 10.05;
// Fire-ball art points left at zero rotation.
const FIREBALL_SPINE_ROTATION_OFFSET_RAD = Math.PI / 2;
const FIREBALL_SPINE_FORWARD_OFFSET_PX = 20;
const COMPANION_PUNKO_EXCLUSION_RADIUS_PX = 20;
const FAIL_SCREEN_DELAY_MS = 1500;
const LEVEL_COMPLETE_SHOT_TURN_BONUS = 3;
const PHYSICS_DEBUG_DEPTH = WORLD_DEPTH.PUNKO_KILL_PROGRESS + 3;
const PHYSICS_DEBUG_STROKE_WIDTH = 2;
const AIM_PREVIEW_BOUNCE_MAX_LENGTH_PX = 100;
const AIM_BALL_BLOCK_HIT_COOLDOWN_MS = 100;
const MatterLib = Phaser.Physics.Matter.Matter;
const REWARDS_SCREEN_DELAY_MS = 1000;

export class PunkoAimingRuntime {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.aimTopLimitY = options.aimTopLimitY ?? AIM_TOP_LIMIT_Y;
        this.isAiming = false;
        this.aimLineGraphics = null;
        this.aimBalls = [];
        this.lastAimDirection = null;
        this.lastAimOrigin = null;
        this.pendingBurstEvents = [];
        /** After a burst, walk once `aimBalls` is empty (all balls resolved or off-screen). */
        this.pendingBaseWalkAfterBallsClear = false;
        /** Open prize-block boosters menu only after the current shot turn fully ends. */
        this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
        /** Resume pending base-walk once prize-block boosters menu closes. */
        this.pendingWalkAfterPrizeBlockBoostersMenuClose = false;
        /** In levels mode, defer post-turn level advance until prize boosters menu closes. */
        this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = false;
        /** Carry out-of-balls fail check when levels advance is deferred to boosters-menu close. */
        this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = false;
        /** Timer to wait remaining reveal delay from lootbox animation start. */
        this.pendingPrizeBlockBoostersMenuDelayEvent = null;
        this.pendingFailScreenEvent = null;
        this.pendingRewardsScreenEvent = null;
        /** Invalidate stale async prize-open waits after reset/fail. */
        this.pendingPrizeBlockBoostersMenuAwaitToken = 0;
        this.blockerManager = null;
        this.failTriggered = false;
        this.victoryTriggered = false;
        this.remainingShotBalls = Number.POSITIVE_INFINITY;
        this.shotTurnsFiredCount = 0;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.razorCompanion = null;
        this.jackCompanion = null;
        this.companionSlots = null;
        this.nextCompanionSlotIndex = 0;
        this._onBoostersMenuCardSelected = null;
        this._onBoostersMenuClosed = null;
        this.doubleBallsEnabled = false;
        this.fireballEnabled = Boolean(gameConfig.debug?.defaultSelectFireballBooster);
        this.boundaryBodies = null;
        this.physicsDebugGraphics = null;
        this.physicsDebugEnabled = Boolean(gameConfig.debug?.showBlockerPhysics);
        this._onTogglePhysicsDebugKeyDown = null;
    }

    initialize() {
        this.aimLineGraphics = this.scene.add.graphics();
        this.aimLineGraphics.setDepth(WORLD_DEPTH.PUNKO_KILL_PROGRESS + 2);
        this.blockerManager = new BlockerManager(this.scene, {
            topY: this.aimTopLimitY,
            getBaseY: () => this.getBaseY(),
        });
        this.blockerManager.initialize();
        this.failTriggered = false;
        this.victoryTriggered = false;
        this.remainingShotBalls = this.getConfiguredShotBallLimit();
        this.shotTurnsFiredCount = 0;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.syncRemainingShotBallsToUI();
        this.subscribeToBoostersMenuEvents();
        this.createPhysicsDebugGraphics();
        this.bindPhysicsDebugHotkey();
    }

    destroy() {
        this.unsubscribeFromBoostersMenuEvents();
        this.stopAiming();
        this.aimLineGraphics?.destroy?.();
        this.aimLineGraphics = null;
        this.blockerManager?.destroy?.();
        this.blockerManager = null;
        this.razorCompanion?.destroy?.();
        this.razorCompanion = null;
        this.jackCompanion?.destroy?.();
        this.jackCompanion = null;
        this.companionSlots = null;
        this.nextCompanionSlotIndex = 0;
        this._onBoostersMenuCardSelected = null;
        this.doubleBallsEnabled = false;
        this.fireballEnabled = Boolean(gameConfig.debug?.defaultSelectFireballBooster);
        this.destroyPhysicsDebugGraphics();
        this.unbindPhysicsDebugHotkey();
        this.boundaryBodies = null;
        this.clearPendingPrizeBlockBoostersMenuDelayEvent();
        this.clearPendingFailScreenEvent();
        this.clearPendingRewardsScreenEvent();
        this.pendingPrizeBlockBoostersMenuAwaitToken += 1;
        this.failTriggered = false;
        this.victoryTriggered = false;
        this.remainingShotBalls = Number.POSITIVE_INFINITY;
        this.shotTurnsFiredCount = 0;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.syncRemainingShotBallsToUI();
        this.clearAimBalls();
        this.clearPendingBurstEvents();
        this.clearPendingBaseWalk();
    }

    subscribeToBoostersMenuEvents() {
        if (this._onBoostersMenuCardSelected) {
            return;
        }
        this._onBoostersMenuCardSelected = (cardId) => {
            if (cardId === CardId.Jack) {
                this.spawnJackCompanionFromPrizeBlock();
            } else if (cardId === CardId.Razor) {
                this.spawnRazorCompanionFromPrizeBlock();
            } else if (cardId === CardId.DoubleBalls) {
                this.doubleBallsEnabled = true;
            } else if (cardId === CardId.Fireball) {
                this.fireballEnabled = true;
            }
        };
        this._onBoostersMenuClosed = () => {
            this.completeDeferredLevelsAdvanceAfterPrizeMenuClose();
            if (this.failTriggered || this.scene?.isGameOver) {
                return;
            }
            if (!this.pendingWalkAfterPrizeBlockBoostersMenuClose) {
                return;
            }
            this.pendingWalkAfterPrizeBlockBoostersMenuClose = false;
            this.beginPunkoBaseWalk();
        };
        eventBus.on(events.boostersMenu.cardSelected, this._onBoostersMenuCardSelected);
        eventBus.on(events.boostersMenu.closed, this._onBoostersMenuClosed);
    }

    unsubscribeFromBoostersMenuEvents() {
        if (this._onBoostersMenuCardSelected) {
            eventBus.removeListener(events.boostersMenu.cardSelected, this._onBoostersMenuCardSelected);
            this._onBoostersMenuCardSelected = null;
        }
        if (this._onBoostersMenuClosed) {
            eventBus.removeListener(events.boostersMenu.closed, this._onBoostersMenuClosed);
            this._onBoostersMenuClosed = null;
        }
    }

    hasActiveAimBalls() {
        return this.aimBalls.length > 0;
    }

    isBallOutsideDesignView(pos) {
        const m = AIM_BALL_RADIUS + AIM_BALL_OFFSCREEN_MARGIN_PX;
        const w = screenUtils.getDesignWidth();
        const h = screenUtils.getDesignHeight();
        return pos.x < -m || pos.x > w + m || pos.y < -m || pos.y > h + m;
    }

    handlePointerDown(pointer) {
        if (!this.scene.punko || !this.scene.isPlayerInteractionAllowed()) {
            return;
        }
        if (this.scene.punko.isWalkingInBase?.()) {
            return;
        }
        if (this.hasActiveAimBalls()) {
            return;
        }
        if (this.shouldOpenStoreOnNextShotAttempt()) {
            openStoreLink();
            this.shotTurnsFiredCount = 0;
            return;
        }
        this.startAiming(pointer);
    }

    handlePointerMove(pointer) {
        if (!this.isAiming) return;
        this.updateAimLine(pointer);
    }

    handlePointerUp() {
        this.stopAiming({ fireBurst: true });
    }

    onDragCancel() {
        this.stopAiming({ fireBurst: false });
    }

    update(delta) {
        if (this.failTriggered || this.victoryTriggered) {
            return;
        }
        const blockerUpdateResult = this.blockerManager?.update?.(delta) ?? { reachedBase: false };
        if (blockerUpdateResult.reachedBase) {
            this.triggerFailFromBlockerBreach();
        }
        if (this.aimBalls.length) {
            const dt = Math.max(0, delta / 1000);
            for (let i = this.aimBalls.length - 1; i >= 0; i--) {
                const ball = this.aimBalls[i];
                if (!ball?.circle?.active) {
                    this.destroyAimBallAtIndex(i);
                    continue;
                }
                ball.ageMs = (ball.ageMs ?? 0) + delta;
                if (ball.ageMs >= AIM_BALL_MAX_LIFETIME_MS) {
                    ball.remove = true;
                    ball.removeDueToIdleLifetime = true;
                } else {
                    this.updateAimBall(ball, dt);
                }
                if (ball.remove) {
                    this.destroyAimBallAtIndex(i);
                }
            }
        }
        this.renderPhysicsDebug();
        this.razorCompanion?.update?.(delta);
        this.jackCompanion?.update?.(delta);
        this.maybeBeginWalkAfterBallsClear();
    }

    triggerFailFromBlockerBreach() {
        this.triggerFail();
    }

    triggerFailFromOutOfBalls() {
        this.triggerFail();
    }

    triggerFail() {
        if (this.failTriggered) return;
        this.failTriggered = true;
        soundManager.playSoundDelayed("sfx/fail/game-over-cue-1", 300, { volume: 0.5 });
        this.stopAiming({ fireBurst: false });
        this.clearAimBalls();
        this.clearPendingBurstEvents();
        this.clearPendingBaseWalk();
        this.scene.isGameOver = true;
        this.scene.punko?.playDieAnimation?.();
        this.clearPendingFailScreenEvent();
        this.clearPendingRewardsScreenEvent();
        this.pendingFailScreenEvent = this.scene.time.delayedCall(FAIL_SCREEN_DELAY_MS, () => {
            this.pendingFailScreenEvent = null;
            this.scene.isPaused = true;
            this.scene.uiManager?.showFailScreen?.(300, {
                playPunkoDieAnimation: false,
                playPoofSound: false,
            });
            eventBus.emit(events.game.gamePaused);
        });
    }

    maybeBeginWalkAfterBallsClear() {
        if (this.aimBalls.length > 0) {
            return;
        }
        if (!this.pendingBaseWalkAfterBallsClear) {
            return;
        }
        const shouldFailWhenStillOutOfShots = this.pendingOutOfBallsFailAfterTurn;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.pendingBaseWalkAfterBallsClear = false;
        const gameMode = gameConfig.gameMode ?? "oneDown";
        const shouldDeferLevelsAdvanceUntilPrizeMenuClose = (
            gameMode === "levels"
            && this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd
            && (this.blockerManager?.hasActiveNonPrizeBlockers?.() === false)
        );
        if (shouldDeferLevelsAdvanceUntilPrizeMenuClose) {
            this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
            const startedOpening = this.startPrizeBlockBoostersMenuOpenSequenceAfterVisuals();
            if (startedOpening) {
                this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = true;
                this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = shouldFailWhenStillOutOfShots;
                return;
            }
        }
        let blockerStepResult = { reachedBase: false, movedDown: false };
        if (gameMode === "oneDown") {
            blockerStepResult = this.blockerManager?.moveDownOneCell?.() ?? blockerStepResult;
        } else if (gameMode === "levels") {
            blockerStepResult = this.blockerManager?.tryAdvanceLevelsModeAfterTurn?.() ?? blockerStepResult;
            if (blockerStepResult.movedDown) {
                this.onLevelsModeMovedDownToNextBand();
            }
        }
        if (blockerStepResult.reachedBase) {
            this.triggerFailFromBlockerBreach();
            return;
        }
        if (shouldFailWhenStillOutOfShots && this.remainingShotBalls === 0) {
            this.triggerFailFromOutOfBalls();
            return;
        }
        if (this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd) {
            this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
            const startedOpening = this.startPrizeBlockBoostersMenuOpenSequenceAfterVisuals();
            if (startedOpening) {
                return;
            }
        }
        this.beginPunkoBaseWalk();
    }

    completeDeferredLevelsAdvanceAfterPrizeMenuClose() {
        if (!this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose) {
            return;
        }
        this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = false;
        const shouldFailWhenStillOutOfShots = this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose;
        this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = false;
        const blockerStepResult = this.blockerManager?.tryAdvanceLevelsModeAfterTurn?.() ?? { reachedBase: false, movedDown: false };
        if (blockerStepResult.movedDown) {
            this.onLevelsModeMovedDownToNextBand();
        }
        if (blockerStepResult.reachedBase) {
            this.triggerFailFromBlockerBreach();
            return;
        }
        if (shouldFailWhenStillOutOfShots && this.remainingShotBalls === 0) {
            this.triggerFailFromOutOfBalls();
        }
    }

    startPrizeBlockBoostersMenuOpenSequenceAfterVisuals() {
        if (this.scene?.isGameOver) {
            return false;
        }
        const remainingDelayMs = Number(this.blockerManager?.getPendingBoostersPrizeOpenDelayMs?.() ?? 0);
        if (!Number.isFinite(remainingDelayMs) || remainingDelayMs <= 0) {
            const openedImmediately = this.scene?.showPrizeBlockBoostersMenu?.() === true;
            if (openedImmediately) {
                this.blockerManager?.finalizeDestroyedBoostersPrizeVisuals?.();
                this.pendingWalkAfterPrizeBlockBoostersMenuClose = true;
                return true;
            }
            return false;
        }
        this.scene.isPaused = true;
        eventBus.emit(events.game.gamePaused, { keepPrizeAnimations: true });
        this.clearPendingPrizeBlockBoostersMenuDelayEvent();
        this.pendingPrizeBlockBoostersMenuAwaitToken += 1;
        const waitToken = this.pendingPrizeBlockBoostersMenuAwaitToken;
        this.pendingPrizeBlockBoostersMenuDelayEvent = this.scene.time.delayedCall(remainingDelayMs, () => {
            this.pendingPrizeBlockBoostersMenuDelayEvent = null;
            if (waitToken !== this.pendingPrizeBlockBoostersMenuAwaitToken) {
                return;
            }
            if (this.scene?.isGameOver) {
                return;
            }
            const opened = this.scene?.showPrizeBlockBoostersMenu?.() === true;
            if (opened) {
                this.blockerManager?.finalizeDestroyedBoostersPrizeVisuals?.();
                this.pendingWalkAfterPrizeBlockBoostersMenuClose = true;
                return;
            }
            this.scene.isPaused = false;
            eventBus.emit(events.game.gameUnpaused);
            this.beginPunkoBaseWalk();
        });
        return true;
    }

    beginPunkoBaseWalk() {
        if (!gameConfig.movePunkoAfterTurn) {
            return;
        }
        this.scene.punko?.beginWalkToRandomBasePosition?.({
            blockedXIntervals: this.getPunkoCompanionBlockedXIntervals(),
        });
    }

    getBaseY() {
        return PUNKO_BASE_DESIGN_Y + gameConfig.baseAreaOffsetY;
    }

    getRandomCompanionTargetBlocker() {
        return this.blockerManager?.getRandomActiveBlockerTarget?.() ?? null;
    }

    getCompanionTargetPosition(blockerIndex) {
        return this.blockerManager?.getBlockerCenter?.(blockerIndex) ?? null;
    }

    applyCompanionDamage(blockerIndex, hitPoint, damage) {
        const hitResult = this.blockerManager?.applyBlockerHit?.(blockerIndex, hitPoint, damage);
        if (hitResult?.damaged && hitResult?.destroyed && hitResult?.isBoss) {
            this.handleBossBlockDestroyed();
            return hitResult;
        }
        if (hitResult?.damaged && hitResult?.destroyed && hitResult?.prize) {
            this.handleDestroyedPrizeBlock(hitResult.prize, hitResult?.prizeEffectOrigin);
        }
        if (hitResult?.damaged && hitResult?.destroyed) {
            this.tryAdvanceLevelsModeImmediatelyAfterWaveClear();
        }
        return hitResult;
    }

    tryAdvanceLevelsModeImmediatelyAfterWaveClear() {
        if (this.failTriggered || this.victoryTriggered || this.scene?.isGameOver) {
            return;
        }
        if ((gameConfig.gameMode ?? "oneDown") !== "levels") {
            return;
        }
        const hasActiveNonPrizeBlockers = this.blockerManager?.hasActiveNonPrizeBlockers?.() !== false;
        if (hasActiveNonPrizeBlockers) {
            return;
        }
        if (this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd) {
            this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
            const startedOpening = this.startPrizeBlockBoostersMenuOpenSequenceAfterVisuals();
            if (startedOpening) {
                this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = true;
                this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = this.pendingOutOfBallsFailAfterTurn;
                return;
            }
        }
        const blockerStepResult = this.blockerManager?.tryAdvanceLevelsModeAfterTurn?.() ?? { reachedBase: false, movedDown: false };
        if (blockerStepResult.movedDown) {
            this.onLevelsModeMovedDownToNextBand();
        }
        if (blockerStepResult.reachedBase) {
            this.triggerFailFromBlockerBreach();
        }
    }

    onLevelsModeMovedDownToNextBand() {
        // Start the next band in a clean state: no leftover projectiles from previous band.
        this.clearPendingBurstEvents();
        this.clearAimBalls();
        this.addShotTurnBonus(LEVEL_COMPLETE_SHOT_TURN_BONUS);
    }

    handleBossBlockDestroyed() {
        if (this.victoryTriggered || this.failTriggered) {
            return;
        }
        this.victoryTriggered = true;
        this.scene.isGameOver = true;
        this.stopAiming({ fireBurst: false });
        this.clearAimBalls();
        this.clearPendingBurstEvents();
        this.clearPendingBaseWalk();
        this.clearPendingFailScreenEvent();
        this.clearPendingRewardsScreenEvent();
        this.blockerManager?.destroyAllActiveBlockers?.();
        this.pendingRewardsScreenEvent = this.scene.time.delayedCall(REWARDS_SCREEN_DELAY_MS, () => {
            this.pendingRewardsScreenEvent = null;
            if (!this.victoryTriggered || !this.scene?.isGameOver) {
                return;
            }
            this.scene?.uiManager?.showRewardsScreen?.(300, { pauseGame: true });
        });
    }

    onRewardsPanelShown() {
        this.blockerManager?.clearAllZombieVisuals?.();
    }

    initializeCompanionSlotsIfNeeded() {
        if (Array.isArray(this.companionSlots) && this.companionSlots.length > 0) {
            return;
        }
        const centerX = screenUtils.getDesignCenterX();
        this.companionSlots = [
            { x: centerX - RAZOR_SLOT_OFFSET_X, y: RAZOR_SLOT_Y + gameConfig.baseAreaOffsetY },
            { x: centerX + RAZOR_SLOT_OFFSET_X, y: RAZOR_SLOT_Y + gameConfig.baseAreaOffsetY },
        ].sort(() => Math.random() - 0.5);
        this.nextCompanionSlotIndex = 0;
    }

    acquireCompanionSlot() {
        this.initializeCompanionSlotsIfNeeded();
        const slot = this.companionSlots[this.nextCompanionSlotIndex];
        if (slot) {
            this.nextCompanionSlotIndex += 1;
            return slot;
        }
        return this.companionSlots[0] ?? null;
    }

    getCompanionsAtlasKey() {
        return this.scene?.registry?.get?.("__companionsAtlasKey")
            || this.scene?.registry?.get?.("__razorAtlasKey")
            || "all-atlas";
    }

    spawnRazorCompanionFromPrizeBlock() {
        if (this.razorCompanion) return;
        if (!this.scene?.cache?.json?.exists?.("razor-data")) {
            console.warn("[RazorCompanion] Missing razor-data spine asset; cannot spawn Razor.");
            return;
        }
        const slot = this.acquireCompanionSlot();
        if (!slot) return;
        const centerX = screenUtils.getDesignCenterX();
        const initialFacingRight = slot.x < centerX;
        const companionsAtlasKey = this.getCompanionsAtlasKey();
        this.razorCompanion = new RazorCompanion(this.scene, {
            x: slot.x,
            y: slot.y,
            initialFacingRight,
            atlasKey: companionsAtlasKey,
            getRandomTarget: () => this.getRandomCompanionTargetBlocker(),
            getTargetPosition: (blockerIndex) => this.getCompanionTargetPosition(blockerIndex),
            getCollisionSegments: () => this.getAimBlockingSegments(),
            onHitDamage: (blockerIndex, hitPoint) => this.applyCompanionDamage(blockerIndex, hitPoint, RAZOR_MISSILE_DAMAGE),
        });
    }

    getJackPiercingShotResult(from, target) {
        const dx = target.x - from.x;
        const dy = target.y - from.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.001) {
            return null;
        }
        const targetBlockerIndex = Number.isInteger(target?.blockerIndex) ? target.blockerIndex : null;
        const directionX = dx / len;
        const directionY = dy / len;
        const rayDistance = Math.max(screenUtils.getDesignWidth(), screenUtils.getDesignHeight()) * 3;
        const farPoint = {
            x: from.x + directionX * rayDistance,
            y: from.y + directionY * rayDistance,
        };
        const segments = this.blockerManager?.getCollisionSegments?.() ?? [];
        const nearestBoundaryHit = { t: 1, x: farPoint.x, y: farPoint.y };
        const hitsByBlockerIndex = new Map();
        for (const segment of segments) {
            const hit = intersectLineSegments(from, farPoint, segment.start, segment.end);
            if (!hit) continue;
            if (segment.type === "blocker") {
                const existing = hitsByBlockerIndex.get(segment.blockerIndex);
                if (!existing || hit.t < existing.t) {
                    hitsByBlockerIndex.set(segment.blockerIndex, {
                        blockerIndex: segment.blockerIndex,
                        hitPoint: { x: hit.x, y: hit.y },
                        t: hit.t,
                    });
                }
                continue;
            }
            if ((segment.type === "top" || segment.type === "left" || segment.type === "right") && hit.t < nearestBoundaryHit.t) {
                nearestBoundaryHit.t = hit.t;
                nearestBoundaryHit.x = hit.x;
                nearestBoundaryHit.y = hit.y;
            }
        }
        const hits = [...hitsByBlockerIndex.values()]
            .filter(hit => hit.t >= 0 && hit.t <= nearestBoundaryHit.t + 1e-6)
            .sort((a, b) => a.t - b.t);
        const targetHit = targetBlockerIndex === null
            ? null
            : hits.find(hit => hit.blockerIndex === targetBlockerIndex) ?? null;
        return {
            hits,
            endPoint: { x: nearestBoundaryHit.x, y: nearestBoundaryHit.y },
            targetHitPoint: targetHit?.hitPoint ?? null,
        };
    }

    spawnJackCompanionFromPrizeBlock() {
        if (this.jackCompanion) return;
        if (!this.scene?.cache?.json?.exists?.("jack-data")) {
            console.warn("[JackCompanion] Missing jack-data spine asset; cannot spawn Jack.");
            return;
        }
        const slot = this.acquireCompanionSlot();
        if (!slot) return;
        const centerX = screenUtils.getDesignCenterX();
        const initialFacingRight = slot.x < centerX;
        const companionsAtlasKey = this.getCompanionsAtlasKey();
        this.jackCompanion = new JackCompanion(this.scene, {
            x: slot.x,
            y: slot.y,
            initialFacingRight,
            atlasKey: companionsAtlasKey,
            getRandomTarget: () => this.getRandomCompanionTargetBlocker(),
            getTargetPosition: (blockerIndex) => this.getCompanionTargetPosition(blockerIndex),
            getPiercingHits: (from, target) => this.getJackPiercingShotResult(from, target),
            onDamage: (blockerIndex, hitPoint) => this.applyCompanionDamage(blockerIndex, hitPoint, JACK_SHOT_DAMAGE),
        });
    }

    openBoostersFromPrizeBlock() {
        this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = true;
    }

    spawnBallsBombBurst(origin) {
        const originX = Number(origin?.x);
        const originY = Number(origin?.y);
        if (!Number.isFinite(originX) || !Number.isFinite(originY)) {
            return;
        }
        this.scene?.effectsManager?.playBallsBombExplosionEffect?.(originX, originY);
        soundManager.playSound("sfx/balls-bomb/rush");
        const burstOrigin = { x: originX, y: originY };
        for (let i = 0; i < BALLS_BOMB_BURST_COUNT; i++) {
            const angleDeg = i * BALLS_BOMB_ANGLE_STEP_DEGREES;
            const angleRad = Phaser.Math.DegToRad(angleDeg);
            this.spawnAimBall(burstOrigin, {
                x: Math.cos(angleRad),
                y: Math.sin(angleRad),
            });
        }
    }

    handleDestroyedPrizeBlock(prize, prizeEffectOrigin = null) {
        switch (prize) {
            case "boosters":
                this.openBoostersFromPrizeBlock();
                break;
            case "jack":
                this.spawnJackCompanionFromPrizeBlock();
                break;
            case "razor":
                this.spawnRazorCompanionFromPrizeBlock();
                break;
            case "balls-bomb":
                this.spawnBallsBombBurst(prizeEffectOrigin);
                break;
            default:
                break;
        }
    }

    getPunkoCompanionBlockedXIntervals() {
        const intervals = [];
        const addCompanionInterval = (companion) => {
            if (!companion?.spine?.active) return;
            const position = companion.getPosition?.();
            const x = Number(position?.x);
            if (!Number.isFinite(x)) return;
            intervals.push({
                minX: x - COMPANION_PUNKO_EXCLUSION_RADIUS_PX,
                maxX: x + COMPANION_PUNKO_EXCLUSION_RADIUS_PX,
            });
        };
        addCompanionInterval(this.razorCompanion);
        addCompanionInterval(this.jackCompanion);
        return intervals;
    }

    getAimBlockingSegments() {
        return this.blockerManager?.getCollisionSegments?.() ?? [];
    }

    createBoundaryBodies() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const topY = this.aimTopLimitY;
        const baseY = this.getBaseY();
        const wallThickness = 8;
        const wallHeight = Math.max(1, height - topY);
        const createBody = (x, y, bodyWidth, bodyHeight, colliderType) => {
            const body = MatterLib.Bodies.rectangle(x, y, bodyWidth, bodyHeight, { isStatic: true });
            body.plugin = { ...(body.plugin || {}), colliderType };
            return body;
        };
        this.boundaryBodies = {
            top: createBody(width / 2, topY - wallThickness * 0.5, width + wallThickness * 2, wallThickness, "top"),
            left: createBody(-wallThickness * 0.5, topY + wallHeight * 0.5, wallThickness, wallHeight + wallThickness, "left"),
            right: createBody(width + wallThickness * 0.5, topY + wallHeight * 0.5, wallThickness, wallHeight + wallThickness, "right"),
            base: createBody(width / 2, baseY + wallThickness * 0.5, width + wallThickness * 2, wallThickness, "base"),
        };
    }

    getCollisionBodies({ includeBase = false } = {}) {
        if (!this.boundaryBodies) {
            this.createBoundaryBodies();
        }
        const blockerBodies = this.blockerManager?.getCollisionBodies?.() ?? [];
        const bodies = [
            this.boundaryBodies.top,
            this.boundaryBodies.left,
            this.boundaryBodies.right,
            ...blockerBodies,
        ];
        if (includeBase) {
            bodies.push(this.boundaryBodies.base);
        }
        return bodies.filter(Boolean);
    }

    startAiming(pointer) {
        const pointerY = pointer.worldY ?? pointer.y;
        if (pointerY >= this.getBaseY()) {
            this.stopAiming();
            return;
        }
        this.isAiming = true;
        this.updateAimLine(pointer);
    }

    stopAiming({ fireBurst = false } = {}) {
        const wasAiming = this.isAiming;
        this.isAiming = false;
        this.aimLineGraphics?.clear();
        if (fireBurst && wasAiming) {
            this.fireBurstFromLastAim();
        }
    }

    updateAimLine(pointer) {
        if (!this.aimLineGraphics || !this.scene.punko) {
            return;
        }

        const punkoPos = this.scene.punko.getPosition();
        const origin = { x: punkoPos.x, y: punkoPos.y + LINE_START_OFFSET_Y };
        const pointerX = pointer.worldX ?? pointer.x;
        const pointerY = pointer.worldY ?? pointer.y;
        if (pointerY >= this.getBaseY()) {
            this.aimLineGraphics.clear();
            return;
        }

        const direction = this.computeAimDirection(origin, { x: pointerX, y: pointerY });
        if (!direction) {
            this.aimLineGraphics.clear();
            return;
        }
        const previewBounces = this.getConfiguredAimPreviewBounces();
        const aimPathPoints = this.computeAimPath(origin, direction, previewBounces);
        const primaryEndPoint = aimPathPoints[1] ?? origin;
        const vectorLength = Math.hypot(primaryEndPoint.x - origin.x, primaryEndPoint.y - origin.y);
        if (vectorLength > 0.001) {
            this.lastAimOrigin = { ...origin };
            this.lastAimDirection = direction;
        }
        this.drawAimPath(aimPathPoints);
    }

    computeAimDirection(origin, target) {
        const clampedTargetY = Math.max(this.aimTopLimitY, Math.min(target.y, origin.y - 1));
        const dx = target.x - origin.x;
        const dy = clampedTargetY - origin.y;
        const length = Math.hypot(dx, dy);
        if (length < 0.001) {
            return null;
        }
        return { x: dx / length, y: dy / length };
    }

    computeAimPath(origin, direction, previewBounces = 0) {
        const rayDistance = Math.max(screenUtils.getDesignWidth(), screenUtils.getDesignHeight()) * 3;
        const points = [{ x: origin.x, y: origin.y }];
        const totalSegments = Math.max(1, 1 + Math.max(0, Math.floor(previewBounces)));
        let currentOrigin = { x: origin.x, y: origin.y };
        let currentDirection = { x: direction.x, y: direction.y };
        let remainingBouncePreviewLength = AIM_PREVIEW_BOUNCE_MAX_LENGTH_PX;
        const collisionBodies = this.getCollisionBodies({ includeBase: false });

        for (let segmentIndex = 0; segmentIndex < totalSegments; segmentIndex++) {
            const farPoint = {
                x: currentOrigin.x + currentDirection.x * rayDistance,
                y: currentOrigin.y + currentDirection.y * rayDistance,
            };
            const hit = getNearestIntersectionOnBodies(currentOrigin, farPoint, collisionBodies);
            const fullSegmentEnd = hit ? { x: hit.x, y: hit.y } : farPoint;
            const fullSegmentLength = Math.hypot(
                fullSegmentEnd.x - currentOrigin.x,
                fullSegmentEnd.y - currentOrigin.y,
            );
            if (fullSegmentLength < 1e-6) {
                break;
            }
            const isBounceSegment = segmentIndex > 0;
            if (isBounceSegment) {
                if (remainingBouncePreviewLength <= 0) {
                    break;
                }
                if (fullSegmentLength > remainingBouncePreviewLength) {
                    const t = remainingBouncePreviewLength / fullSegmentLength;
                    points.push({
                        x: currentOrigin.x + (fullSegmentEnd.x - currentOrigin.x) * t,
                        y: currentOrigin.y + (fullSegmentEnd.y - currentOrigin.y) * t,
                    });
                    break;
                }
                remainingBouncePreviewLength -= fullSegmentLength;
            }
            if (!hit) {
                points.push(fullSegmentEnd);
                break;
            }
            points.push(fullSegmentEnd);
            if (segmentIndex >= totalSegments - 1) {
                break;
            }
            const reflected = this.reflectVelocity(currentDirection, hit);
            const reflectedLength = Math.hypot(reflected.x, reflected.y);
            if (reflectedLength < 1e-6) {
                break;
            }
            currentDirection = {
                x: reflected.x / reflectedLength,
                y: reflected.y / reflectedLength,
            };
            currentOrigin = {
                x: hit.x + currentDirection.x * BOUNCE_POSITION_EPSILON,
                y: hit.y + currentDirection.y * BOUNCE_POSITION_EPSILON,
            };
        }
        return points;
    }

    getConfiguredAimPreviewBounces() {
        if (!gameConfig.aimPreview?.showBouncePath) {
            return 0;
        }
        const configured = Number(gameConfig.aimPreview?.bouncePathBounces);
        if (!Number.isFinite(configured)) {
            return 1;
        }
        return Math.max(0, Math.floor(configured));
    }

    computeAimEndPoint(origin, target) {
        const direction = this.computeAimDirection(origin, target);
        if (!direction) {
            return { x: origin.x, y: origin.y };
        }
        const rayDistance = Math.max(screenUtils.getDesignWidth(), screenUtils.getDesignHeight()) * 3;
        const farPoint = {
            x: origin.x + direction.x * rayDistance,
            y: origin.y + direction.y * rayDistance,
        };

        const hit = getNearestIntersectionOnBodies(origin, farPoint, this.getCollisionBodies({ includeBase: false }));
        if (hit) {
            return { x: hit.x, y: hit.y };
        }
        return farPoint;
    }

    drawAimPath(points) {
        if (!this.aimLineGraphics) return;
        if (!Array.isArray(points) || points.length < 2) {
            this.aimLineGraphics.clear();
            return;
        }
        this.aimLineGraphics.clear();
        this.aimLineGraphics.lineStyle(3, 0x72f4ff, 0.95);
        this.aimLineGraphics.beginPath();
        this.aimLineGraphics.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            this.aimLineGraphics.lineTo(points[i].x, points[i].y);
        }
        this.aimLineGraphics.strokePath();
        this.aimLineGraphics.fillStyle(0x72f4ff, 1);
        const end = points[points.length - 1];
        this.aimLineGraphics.fillCircle(end.x, end.y, 4);
    }

    fireBurstFromLastAim() {
        if (!this.lastAimDirection || !this.lastAimOrigin) {
            return;
        }
        const requestedBurstCount = this.getPunkoBurstCount();
        const availableShots = this.consumeShotBalls(1);
        if (availableShots <= 0) {
            this.triggerFailFromOutOfBalls();
            return;
        }
        this.shotTurnsFiredCount += 1;
        const burstCount = requestedBurstCount;
        this.pendingOutOfBallsFailAfterTurn = this.remainingShotBalls === 0;
        const punko = this.scene.punko;
        const facingRight = this.lastAimDirection.x > 0;
        const isFireballShot = this.isFireballBoosterActive();
        this.clearPendingBurstEvents();
        for (let i = 0; i < burstCount; i++) {
            const delayMs = i * AIM_BURST_SHOT_INTERVAL_MS;
            const event = this.scene.time.delayedCall(delayMs, () => {
                punko?.onRequestShoot?.({
                    facingRight,
                    playAttackAnimation: true,
                    playShootSound: i === 0,
                    isFireballShot,
                });
                this.spawnAimBall(this.lastAimOrigin, this.lastAimDirection);
                if (i === burstCount - 1) {
                    this.pendingBaseWalkAfterBallsClear = true;
                }
            });
            this.pendingBurstEvents.push(event);
        }
    }

    getPunkoBurstCount() {
        if (this.doubleBallsEnabled || gameState.inventoryCardIds.includes(CardId.DoubleBalls)) {
            const doubleBallsLevel = gameState.getCardLevel(CardId.DoubleBalls);
            const levelConfig = getCardLevelConfig(CardId.DoubleBalls, doubleBallsLevel);
            const configuredBalls = Number(levelConfig?.balls);
            if (Number.isFinite(configuredBalls)) {
                return Math.max(1, Math.floor(configuredBalls));
            }
            return 2;
        }
        return 1;
    }

    getConfiguredShotBallLimit() {
        const configuredLimit = Number(gameConfig.punkoShotBallLimit);
        if (!Number.isFinite(configuredLimit)) {
            return Number.POSITIVE_INFINITY;
        }
        return Math.max(0, Math.floor(configuredLimit));
    }

    getConfiguredStoreOpenOnShotAttemptCount() {
        const rawConfiguredCount = gameConfig.storeOpenOnShotAttemptCount;
        if (rawConfiguredCount === null || rawConfiguredCount === undefined) {
            return Number.POSITIVE_INFINITY;
        }
        const configuredCount = Number(rawConfiguredCount);
        if (!Number.isFinite(configuredCount) || configuredCount < 1) {
            return Number.POSITIVE_INFINITY;
        }
        return Math.floor(configuredCount);
    }

    shouldOpenStoreOnNextShotAttempt() {
        const threshold = this.getConfiguredStoreOpenOnShotAttemptCount();
        return Number.isFinite(threshold) && this.shotTurnsFiredCount >= threshold;
    }

    consumeShotBalls(requestedBallCount) {
        const requested = Math.max(0, Math.floor(Number(requestedBallCount) || 0));
        if (requested <= 0) {
            return 0;
        }
        if (!Number.isFinite(this.remainingShotBalls)) {
            this.syncRemainingShotBallsToUI();
            return requested;
        }
        const consumed = Math.min(requested, this.remainingShotBalls);
        this.remainingShotBalls = Math.max(0, this.remainingShotBalls - consumed);
        this.syncRemainingShotBallsToUI();
        return consumed;
    }

    syncRemainingShotBallsToUI() {
        this.scene?.uiManager?.setRemainingBalls?.(this.remainingShotBalls);
    }

    addShotTurnBonus(bonusCount) {
        const bonus = Math.max(0, Math.floor(Number(bonusCount) || 0));
        if (bonus <= 0) {
            return 0;
        }
        if (Number.isFinite(this.remainingShotBalls)) {
            this.remainingShotBalls += bonus;
            this.syncRemainingShotBallsToUI();
            this.scene?.uiManager?.showRemainingBallsGain?.(bonus);
            return bonus;
        }
        return 0;
    }

    isFireballBoosterActive() {
        return this.fireballEnabled || gameState.inventoryCardIds.includes(CardId.Fireball);
    }

    getAimBallHitDamage() {
        if (this.isFireballBoosterActive()) {
            return FIREBALL_AIM_BALL_HIT_DAMAGE;
        }
        return DEFAULT_AIM_BALL_HIT_DAMAGE;
    }

    createAimBallFireballSpine(origin) {
        if (!this.isFireballBoosterActive()) {
            return null;
        }
        if (!this.scene?.cache?.json?.exists?.(FIREBALL_SPINE_SKELETON_KEY)) {
            return null;
        }
        const fireballSpine = this.scene.spineManager?.createSpine?.(
            origin.x,
            origin.y,
            FIREBALL_SPINE_SKELETON_KEY,
            "all-atlas",
            FIREBALL_SPINE_ANIMATION,
            true,
        );
        // Fireball2 relies on the explicit "Normal" skin for visible body/light attachments.
        fireballSpine?.skeleton?.setSkinByName?.(FIREBALL_SPINE_SKIN);
        fireballSpine?.skeleton?.setSlotsToSetupPose?.();
        fireballSpine?.setScale?.(FIREBALL_SPINE_SCALE);
        fireballSpine?.setDepth?.(WORLD_DEPTH.PROJECTILE + FIREBALL_SPINE_DEPTH_OFFSET);
        return fireballSpine ?? null;
    }

    updateAimBallFireballSpineTransform(ball) {
        const fireballSpine = ball?.fireballSpine;
        if (!fireballSpine?.active) {
            return;
        }
        const vx = Number(ball?.velocity?.x);
        const vy = Number(ball?.velocity?.y);
        if (!Number.isFinite(vx) || !Number.isFinite(vy)) {
            fireballSpine.x = ball.position.x;
            fireballSpine.y = ball.position.y;
            return;
        }
        const velocityMagnitude = Math.hypot(vx, vy);
        if (velocityMagnitude < 0.001) {
            fireballSpine.x = ball.position.x;
            fireballSpine.y = ball.position.y;
            return;
        }
        const directionX = vx / velocityMagnitude;
        const directionY = vy / velocityMagnitude;
        fireballSpine.x = ball.position.x + directionX * FIREBALL_SPINE_FORWARD_OFFSET_PX;
        fireballSpine.y = ball.position.y + directionY * FIREBALL_SPINE_FORWARD_OFFSET_PX;
        const targetRotation = Math.atan2(vy, vx) + FIREBALL_SPINE_ROTATION_OFFSET_RAD;
        fireballSpine.setRotation?.(targetRotation);
    }

    spawnAimBall(origin, direction) {
        const circle = this.scene.add.circle(origin.x, origin.y, AIM_BALL_RADIUS, AIM_BALL_COLOR_START, AIM_BALL_ALPHA);
        circle.setDepth(WORLD_DEPTH.PROJECTILE + 0.1);
        const fireballSpine = this.createAimBallFireballSpine(origin);
        const trail = fireballSpine ? null : new UniformProjectileTrail({
            scene: this.scene,
            depth: WORLD_DEPTH.PROJECTILE_TRAIL_MAGIC,
            color: AIM_BALL_COLOR_START,
            alpha: 1,
            updateInterval: 14,
            // Short trail + constant width from head to tail.
            pointLifetime: 3.5,
            decayRate: 0.8 * 60,
            width: AIM_BALL_TRAIL_WIDTH,
            maxLengthPx: AIM_BALL_TRAIL_MAX_LENGTH_PX,
            roundCaps: true,
        });
        this.aimBalls.push({
            circle,
            fireballSpine,
            trail,
            position: { x: origin.x, y: origin.y },
            velocity: {
                x: direction.x * AIM_BALL_SPEED_PX_PER_SEC,
                y: direction.y * AIM_BALL_SPEED_PX_PER_SEC,
            },
            initialSpeedPxPerSec: AIM_BALL_SPEED_PX_PER_SEC,
            bounces: 0,
            /** Per-block hit throttle: blockerIndex -> last accepted hit timestamp (ms). */
            blockerHitTimestampsMs: new Map(),
            remove: false,
            ageMs: 0,
        });
        const spawnedBall = this.aimBalls[this.aimBalls.length - 1];
        this.updateBallColorForBounceProgress(spawnedBall);
        this.updateAimBallFireballSpineTransform(spawnedBall);
    }

    updateAimBall(ball, dt) {
        let remainingTime = dt;
        let collisionLoops = 0;

        while (remainingTime > 0 && collisionLoops < MAX_COLLISIONS_PER_UPDATE && !ball.remove) {
            collisionLoops += 1;
            const segmentEnd = {
                x: ball.position.x + ball.velocity.x * remainingTime,
                y: ball.position.y + ball.velocity.y * remainingTime,
            };
            const hit = this.findNearestCollision(
                ball.position,
                segmentEnd,
                this.getCollisionBodies({ includeBase: true }),
            );
            if (!hit) {
                ball.position = segmentEnd;
                break;
            }

            const colliderType = hit.body?.plugin?.colliderType;
            if (colliderType === "base") {
                ball.remove = true;
                break;
            }

            if (colliderType === "blocker") {
                const blockerIndex = Number(hit.body?.plugin?.blockerIndex);
                const nowMs = this.scene?.time?.now ?? Date.now();
                const timestamps = ball.blockerHitTimestampsMs;
                const canThrottleByBlocker = Number.isInteger(blockerIndex) && timestamps instanceof Map;
                const lastAcceptedMs = canThrottleByBlocker ? timestamps.get(blockerIndex) : undefined;
                const withinCooldown = Number.isFinite(lastAcceptedMs) && (nowMs - lastAcceptedMs) < AIM_BALL_BLOCK_HIT_COOLDOWN_MS;
                if (!withinCooldown) {
                    const hitResult = this.blockerManager?.applyBlockerHit?.(
                        blockerIndex,
                        { x: hit.x, y: hit.y },
                        this.getAimBallHitDamage(),
                    );
                    if (hitResult?.damaged && hitResult?.destroyed && hitResult?.isBoss) {
                        this.handleBossBlockDestroyed();
                        ball.remove = true;
                        return;
                    }
                    if (hitResult?.damaged && hitResult?.destroyed && hitResult?.prize) {
                        this.handleDestroyedPrizeBlock(hitResult.prize, hitResult?.prizeEffectOrigin);
                    }
                    if (hitResult?.damaged && hitResult?.destroyed) {
                        this.tryAdvanceLevelsModeImmediatelyAfterWaveClear();
                    }
                    if (canThrottleByBlocker) {
                        timestamps.set(blockerIndex, nowMs);
                    }
                    soundManager.playAimBallBounceSound(ball.bounces + 1);
                }
                // Timeout is inactivity-based: any blocker hit refreshes it.
                ball.ageMs = 0;
            }

            ball.bounces += 1;
            this.updateBallColorForBounceProgress(ball);
            if (colliderType !== "blocker") {
                soundManager.playAimBallBounceSound(ball.bounces);
            }

            const reflectedVelocity = this.reflectVelocity(ball.velocity, hit);
            const speedAfterBounce = this.getSpeedForBounceProgress(ball, ball.bounces);
            const spedUpVelocity = this.setVelocityMagnitude(reflectedVelocity, speedAfterBounce);
            const travelBeforeHit = Math.max(0, Math.min(1, hit.t));
            remainingTime *= (1 - travelBeforeHit);
            const speedForEpsilon = Math.max(0.001, Math.hypot(spedUpVelocity.x, spedUpVelocity.y));
            ball.position = {
                x: hit.x + (spedUpVelocity.x / speedForEpsilon) * BOUNCE_POSITION_EPSILON,
                y: hit.y + (spedUpVelocity.y / speedForEpsilon) * BOUNCE_POSITION_EPSILON,
            };
            const incomingVelocity = { x: ball.velocity.x, y: ball.velocity.y };
            ball.velocity = spedUpVelocity;
            const collisionNormal = this.getBounceEffectCollisionNormal(hit, incomingVelocity);
            const collisionNormalAngle =
                Math.atan2(collisionNormal.y, collisionNormal.x) + ZOMBIE_BREAKER_HIT_ROTATION_OFFSET_RAD;
            const ox = collisionNormal.x * ZOMBIE_BREAKER_BOUNCE_EFFECT_OFFSET_PX;
            const oy = collisionNormal.y * ZOMBIE_BREAKER_BOUNCE_EFFECT_OFFSET_PX;
            this.scene?.effectsManager?.playZombieBreakerBounceHit?.(
                hit.x + ox,
                hit.y + oy,
                collisionNormalAngle,
                undefined,
                ZOMBIE_BREAKER_BOUNCE_EFFECT_SCALE,
            );
        }

        ball.circle.x = ball.position.x;
        ball.circle.y = ball.position.y;
        this.updateAimBallFireballSpineTransform(ball);
        ball.trail?.update?.(dt * 1000, ball.position.x, ball.position.y);

        if (!ball.remove && this.isBallOutsideDesignView(ball.position)) {
            ball.remove = true;
        }
    }

    findNearestCollision(start, end, bodies) {
        return getNearestIntersectionOnBodies(start, end, bodies);
    }

    getBounceEffectCollisionNormal(hit, incomingVelocity = null) {
        const colliderType = hit?.body?.plugin?.colliderType;
        if (colliderType === "top") return { x: 0, y: 1 };
        if (colliderType === "left") return { x: 1, y: 0 };
        if (colliderType === "right") return { x: -1, y: 0 };
        if (colliderType === "base") return { x: 0, y: -1 };

        let normal = this.normalizeVector(Number(hit?.normalX), Number(hit?.normalY));
        if (normal) {
            if (colliderType === "blocker") {
                const centerX = Number(hit?.body?.position?.x);
                const centerY = Number(hit?.body?.position?.y);
                if (Number.isFinite(centerX) && Number.isFinite(centerY) && Number.isFinite(hit?.x) && Number.isFinite(hit?.y)) {
                    const toHit = this.normalizeVector(hit.x - centerX, hit.y - centerY);
                    if (toHit && normal.x * toHit.x + normal.y * toHit.y < 0) {
                        normal = { x: -normal.x, y: -normal.y };
                    }
                } else if (incomingVelocity) {
                    // Incoming motion should go into the surface; outward normal opposes it.
                    const dotIn = normal.x * incomingVelocity.x + normal.y * incomingVelocity.y;
                    if (dotIn > 0) {
                        normal = { x: -normal.x, y: -normal.y };
                    }
                }
            }
            return normal;
        }

        if (incomingVelocity) {
            normal = this.normalizeVector(-incomingVelocity.x, -incomingVelocity.y);
            if (normal) {
                return normal;
            }
        }
        return { x: 0, y: -1 };
    }

    normalizeVector(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        const len = Math.hypot(x, y);
        if (len < COLLISION_NORMAL_EPS) return null;
        return { x: x / len, y: y / len };
    }

    reflectVelocity(velocity, hit) {
        const nx = Number(hit?.normalX);
        const ny = Number(hit?.normalY);
        if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
            return { x: -velocity.x, y: -velocity.y };
        }
        const dot = velocity.x * nx + velocity.y * ny;
        return {
            x: velocity.x - 2 * dot * nx,
            y: velocity.y - 2 * dot * ny,
        };
    }

    createPhysicsDebugGraphics() {
        if (this.physicsDebugGraphics) return;
        this.physicsDebugGraphics = this.scene.add.graphics();
        this.physicsDebugGraphics.setDepth(PHYSICS_DEBUG_DEPTH);
    }

    destroyPhysicsDebugGraphics() {
        this.physicsDebugGraphics?.destroy?.();
        this.physicsDebugGraphics = null;
    }

    bindPhysicsDebugHotkey() {
        const keyboard = this.scene.input?.keyboard;
        if (!keyboard || this._onTogglePhysicsDebugKeyDown) return;
        this._onTogglePhysicsDebugKeyDown = (event) => {
            if (event?.repeat) return;
            this.physicsDebugEnabled = !this.physicsDebugEnabled;
            if (!this.physicsDebugEnabled) {
                this.physicsDebugGraphics?.clear?.();
            }
        };
        keyboard.on("keydown-P", this._onTogglePhysicsDebugKeyDown);
    }

    unbindPhysicsDebugHotkey() {
        const keyboard = this.scene.input?.keyboard;
        if (!keyboard || !this._onTogglePhysicsDebugKeyDown) return;
        keyboard.off("keydown-P", this._onTogglePhysicsDebugKeyDown);
        this._onTogglePhysicsDebugKeyDown = null;
    }

    renderPhysicsDebug() {
        if (!this.physicsDebugGraphics) return;
        if (!this.physicsDebugEnabled) {
            this.physicsDebugGraphics.clear();
            return;
        }
        const graphics = this.physicsDebugGraphics;
        graphics.clear();
        const bodies = this.getCollisionBodies({ includeBase: true });
        const getColor = (colliderType) => {
            if (colliderType === "blocker") return 0x00e5ff;
            if (colliderType === "base") return 0xff3d00;
            return 0x7c4dff;
        };
        for (const body of bodies) {
            const colliderType = body?.plugin?.colliderType;
            const color = getColor(colliderType);
            graphics.lineStyle(PHYSICS_DEBUG_STROKE_WIDTH, color, 0.9);
            const parts = Array.isArray(body.parts) && body.parts.length > 1 ? body.parts.slice(1) : [body];
            for (const part of parts) {
                if (Number.isFinite(part.circleRadius) && part.circleRadius > 0) {
                    graphics.strokeCircle(part.position.x, part.position.y, part.circleRadius);
                    continue;
                }
                const vertices = part.vertices;
                if (!Array.isArray(vertices) || vertices.length < 2) continue;
                graphics.beginPath();
                graphics.moveTo(vertices[0].x, vertices[0].y);
                for (let i = 1; i < vertices.length; i++) {
                    graphics.lineTo(vertices[i].x, vertices[i].y);
                }
                graphics.closePath();
                graphics.strokePath();
            }
        }
    }

    setVelocityMagnitude(velocity, targetMagnitude) {
        const currentMagnitude = Math.hypot(velocity.x, velocity.y);
        if (currentMagnitude < 0.001) {
            return { x: 0, y: -targetMagnitude };
        }
        const scale = targetMagnitude / currentMagnitude;
        return {
            x: velocity.x * scale,
            y: velocity.y * scale,
        };
    }

    getBounceProgress(bounces) {
        const clampedBounces = Math.max(0, Math.min(AIM_BALL_BOUNCES_TO_MAX_EFFECT, bounces));
        return clampedBounces / AIM_BALL_BOUNCES_TO_MAX_EFFECT;
    }

    getSpeedForBounceProgress(ball, bounces) {
        const clampedBounces = Math.max(0, Math.min(AIM_BALL_BOUNCES_TO_MAX_EFFECT, bounces));
        return ball.initialSpeedPxPerSec * (1 + clampedBounces * AIM_BALL_SPEED_GAIN_PER_BOUNCE);
    }

    updateBallColorForBounceProgress(ball) {
        const progress = this.getBounceProgress(ball.bounces ?? 0);
        const color = this.interpolateColor(AIM_BALL_COLOR_START, AIM_BALL_COLOR_END, progress);
        ball.circle?.setFillStyle?.(color, AIM_BALL_ALPHA);
        if (ball.trail) {
            ball.trail.color = color;
        }
    }

    interpolateColor(startColor, endColor, t) {
        const clampedT = Math.max(0, Math.min(1, t));
        const sr = (startColor >> 16) & 0xff;
        const sg = (startColor >> 8) & 0xff;
        const sb = startColor & 0xff;
        const er = (endColor >> 16) & 0xff;
        const eg = (endColor >> 8) & 0xff;
        const eb = endColor & 0xff;
        const r = Math.round(sr + (er - sr) * clampedT);
        const g = Math.round(sg + (eg - sg) * clampedT);
        const b = Math.round(sb + (eb - sb) * clampedT);
        return (r << 16) | (g << 8) | b;
    }

    clearAimBalls() {
        for (const ball of this.aimBalls) {
            ball?.trail?.destroy?.();
            ball?.fireballSpine?.destroy?.();
            ball?.circle?.destroy?.();
        }
        this.aimBalls = [];
        this.pendingBaseWalkAfterBallsClear = false;
        this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
        this.pendingWalkAfterPrizeBlockBoostersMenuClose = false;
        this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = false;
        this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = false;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.clearPendingPrizeBlockBoostersMenuDelayEvent();
        this.pendingPrizeBlockBoostersMenuAwaitToken += 1;
    }

    destroyAimBallAtIndex(ballIndex) {
        const ball = this.aimBalls[ballIndex];
        if (!ball) return;
        if (ball.removeDueToIdleLifetime) {
            const x = ball.position?.x ?? ball.circle?.x;
            const y = ball.position?.y ?? ball.circle?.y;
            soundManager.playSound("sfx/ball-puff/magic-poof-1");
            this.scene?.effectsManager?.playNormalTurnOffEffect?.(
                x,
                y + 30,
                undefined,
                AIM_BALL_IDLE_TIMEOUT_TURN_OFF_EFFECT_SCALE,
            );
        }
        ball?.trail?.destroy?.();
        ball?.fireballSpine?.destroy?.();
        ball?.circle?.destroy?.();
        this.aimBalls.splice(ballIndex, 1);
        this.blockerManager?.onShotBallDestroyed?.();
    }

    clearPendingBurstEvents() {
        for (const event of this.pendingBurstEvents) {
            event?.remove?.(false);
        }
        this.pendingBurstEvents = [];
    }

    clearPendingBaseWalk() {
        this.pendingBaseWalkAfterBallsClear = false;
        this.pendingPrizeBlockBoostersMenuOpenAtTurnEnd = false;
        this.pendingWalkAfterPrizeBlockBoostersMenuClose = false;
        this.pendingLevelsAdvanceAfterPrizeBlockBoostersMenuClose = false;
        this.pendingOutOfBallsFailAfterPrizeBlockBoostersMenuClose = false;
        this.pendingOutOfBallsFailAfterTurn = false;
        this.clearPendingPrizeBlockBoostersMenuDelayEvent();
        this.pendingPrizeBlockBoostersMenuAwaitToken += 1;
    }

    clearPendingPrizeBlockBoostersMenuDelayEvent() {
        this.pendingPrizeBlockBoostersMenuDelayEvent?.remove?.(false);
        this.pendingPrizeBlockBoostersMenuDelayEvent = null;
    }

    clearPendingFailScreenEvent() {
        this.pendingFailScreenEvent?.remove?.(false);
        this.pendingFailScreenEvent = null;
    }

    clearPendingRewardsScreenEvent() {
        this.pendingRewardsScreenEvent?.remove?.(false);
        this.pendingRewardsScreenEvent = null;
    }

    pauseSpineAnimations(options = null) {
        this.blockerManager?.pauseSpineAnimations?.(options);
        this.razorCompanion?.pauseSpineAnimations?.();
        this.jackCompanion?.pauseSpineAnimations?.();
    }

    resumeSpineAnimations() {
        this.blockerManager?.resumeSpineAnimations?.();
        this.razorCompanion?.resumeSpineAnimations?.();
        this.jackCompanion?.resumeSpineAnimations?.();
    }
}
