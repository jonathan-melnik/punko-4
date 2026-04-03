import { screenUtils } from "../../utils/screen-utils.js";
import { gameConfig } from "../../config/game-config.js";
import { MapGrid } from "./MapGrid.js";
import { BlockerEntity } from "./BlockerEntity.js";
import DEFAULT_BLOCKER_GRID_DEFS from "./BlockerDefinition.js";
import { soundManager } from "../../managers/sound-manager.js";
import {
    expandBlockerCells,
    toAbsoluteOccupiedCells,
    unionBoundingRect,
} from "./blocker-shapes.js";

const GRID_COLUMNS = 7;
const GRID_ROWS = 11;
const BLOCKER_SPEED_GAIN_PER_DESTROYED_SHOT_BALL = 0.1;
const DISCRETE_MOVE_DURATION_MS = 220;
const LEVELS_MOVE_DURATION_MS = 700;

export class BlockerManager {
    constructor(scene, { topY, getBaseY, blockerGridDefs = DEFAULT_BLOCKER_GRID_DEFS } = {}) {
        this.scene = scene;
        this.getBaseY = getBaseY;
        this.grid = new MapGrid({
            columns: GRID_COLUMNS,
            rows: GRID_ROWS,
            topY,
            getBottomY: getBaseY,
        });
        this.blockerGridDefs = blockerGridDefs;
        this.blockers = [];
        this.pendingSpawnEntries = [];
        this.scrollOffsetY = 0;
        this.freezeVisualsUntilMovement = true;
        this.isExternallyPaused = false;
        this.destroyedShotBallCount = 0;
        this.discreteMoveTween = null;
        this.moveDownStepCount = 0;
        this.lastBossIntroSoundLevel = null;
    }

    initialize() {
        const initialRowsOffset = this.getInitialRowsOffset();
        this.blockers = [];
        this.pendingSpawnEntries = this.blockerGridDefs.map((gridDef, order) => {
            const health = Number(gridDef.health);
            if (!Number.isFinite(health) || health <= 0) {
                throw new Error(
                    `Blocker grid def at index ${order} is missing valid "health" (> 0). Received: ${gridDef.health}`,
                );
            }
            const { anchorCol, anchorRow, relativeCells } = expandBlockerCells(gridDef);
            const adjustedAnchorRow = anchorRow + initialRowsOffset;
            const minRelativeRow = relativeCells.reduce(
                (minRow, [, dr]) => Math.min(minRow, Number(dr) || 0),
                Number.POSITIVE_INFINITY,
            );
            const adjustedTopRow = adjustedAnchorRow + minRelativeRow;
            // Skip entries that would already be fully below the visible grid at startup.
            if (adjustedTopRow > GRID_ROWS - 1) {
                return null;
            }
            return {
                anchorCol,
                anchorRow: adjustedAnchorRow,
                relativeCells,
                health: Math.floor(health),
                shapeId: gridDef.shapeId,
                prize: gridDef.prize,
                zombieType: gridDef.enemyType,
                order,
            };
        }).filter(Boolean);
        this.scrollOffsetY = 0;
        // Only realtime starts frozen until first drift movement.
        this.freezeVisualsUntilMovement = this.getGameMode() === "realtime";
        this.isExternallyPaused = false;
        this.destroyedShotBallCount = 0;
        this.discreteMoveTween?.remove?.();
        this.discreteMoveTween = null;
        this.moveDownStepCount = initialRowsOffset;
        this.spawnReadyBlockers();
        this.scheduleBossLevelIntroSoundIfNeeded(200);
        this.applyVisualPauseState();
    }

    update(deltaMs) {
        if (this.getGameMode() !== "realtime") return { reachedBase: false };
        const movementConfig = gameConfig.blockersMoveDown;
        const baseSpeedPxPerSec = Number(movementConfig.speedPxPerSec);
        if (!Number.isFinite(baseSpeedPxPerSec) || baseSpeedPxPerSec <= 0) return { reachedBase: false };
        const speedPxPerSec = baseSpeedPxPerSec * this.getCurrentMoveSpeedMultiplier();
        const dtSec = Math.max(0, deltaMs / 1000);
        let dy = speedPxPerSec * dtSec;
        if (dy <= 0) return { reachedBase: false };
        const baseY = typeof this.getBaseY === "function" ? this.getBaseY() : Number.POSITIVE_INFINITY;
        let reachedBase = false;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0) continue;
            if (blocker.isPrize) continue;
            const remainingToBase = baseY - blocker.getBottomY();
            if (remainingToBase <= 0) {
                reachedBase = true;
                dy = 0;
                break;
            }
            if (remainingToBase < dy) {
                reachedBase = true;
                dy = remainingToBase;
            }
        }
        for (const blocker of this.blockers) {
            blocker?.translateBy?.(dy);
        }
        this.consumePrizeBlockersAtBase(baseY);
        if (dy > 0) {
            if (this.freezeVisualsUntilMovement) {
                this.freezeVisualsUntilMovement = false;
                this.applyVisualPauseState();
            }
            this.scrollOffsetY += dy;
            this.spawnReadyBlockers();
        }
        return { reachedBase };
    }

    moveDownOneCell() {
        return this.moveDownRows(1, { durationMs: DISCRETE_MOVE_DURATION_MS });
    }

    moveDownOneLevelBand() {
        const result = this.moveDownRows(GRID_ROWS, { durationMs: LEVELS_MOVE_DURATION_MS });
        if (result.movedDown) {
            soundManager.playSoundDelayed("sfx/next-level/feature-good-job", 300);
            this.scheduleBossLevelIntroSoundIfNeeded(LEVELS_MOVE_DURATION_MS + 200);
        }
        return result;
    }

    moveDownRows(rowCount, { durationMs = DISCRETE_MOVE_DURATION_MS } = {}) {
        const rows = Math.max(0, Math.floor(Number(rowCount) || 0));
        if (rows <= 0) {
            return { reachedBase: false, movedDown: false, moveDownStepCount: this.moveDownStepCount };
        }
        const cellHeight = this.grid.getMetrics().cellHeight;
        if (!Number.isFinite(cellHeight) || cellHeight <= 0) {
            return { reachedBase: false, movedDown: false, moveDownStepCount: this.moveDownStepCount };
        }
        let dy = cellHeight * rows;
        const baseY = typeof this.getBaseY === "function" ? this.getBaseY() : Number.POSITIVE_INFINITY;
        let reachedBase = false;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0) continue;
            if (blocker.isPrize) continue;
            const remainingToBase = baseY - blocker.getBottomY();
            if (remainingToBase <= 0) {
                reachedBase = true;
                dy = 0;
                break;
            }
            if (remainingToBase < dy) {
                reachedBase = true;
                dy = remainingToBase;
            }
        }
        if (dy > 0) {
            this.moveDownStepCount += rows;
            if (this.freezeVisualsUntilMovement) {
                this.freezeVisualsUntilMovement = false;
                this.applyVisualPauseState();
            }
            this.startDiscreteMoveTween(dy, baseY, durationMs);
        }
        return { reachedBase, movedDown: dy > 0, moveDownStepCount: this.moveDownStepCount };
    }

    tryAdvanceLevelsModeAfterTurn() {
        if (this.getGameMode() !== "levels") {
            return { movedDown: false, reachedBase: false };
        }
        if (this.hasActiveNonPrizeBlockers()) {
            return { movedDown: false, reachedBase: false };
        }
        this.clearRemainingPrizeBlockers();
        if (!this.pendingSpawnEntries.length) {
            return { movedDown: false, reachedBase: false };
        }
        this.destroyDyingZombieVisuals();
        return this.moveDownOneLevelBand();
    }

    destroyDyingZombieVisuals() {
        for (const blocker of this.blockers) {
            if (!blocker?.zombies?.length) continue;
            const remainingVisuals = [];
            for (const visual of blocker.zombies) {
                if (!visual) continue;
                if (visual.isDying && !visual.destroyed) {
                    visual.destroy?.();
                    continue;
                }
                if (!visual.destroyed) {
                    remainingVisuals.push(visual);
                }
            }
            blocker.zombies = remainingVisuals;
        }
    }

    getGameMode() {
        const configuredMode = gameConfig.gameMode;
        if (configuredMode === "realtime" || configuredMode === "oneDown" || configuredMode === "levels") {
            return configuredMode;
        }
        return "oneDown";
    }

    getInitialRowsOffset() {
        if (this.getGameMode() !== "levels") {
            return 0;
        }
        const startLevel = Math.max(0, Math.floor(Number(gameConfig.levelsStartLevel) || 0));
        return startLevel * GRID_ROWS;
    }

    hasActiveNonPrizeBlockers() {
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0) continue;
            if (blocker.isPrize) continue;
            return true;
        }
        return false;
    }

    clearRemainingPrizeBlockers() {
        let clearedAnyPrize = false;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.isPrize) continue;
            clearedAnyPrize = true;
            const prizeVisual = blocker.zombies?.find((visual) => visual?.spine?.active);
            const effectX = Number.isFinite(prizeVisual?.spine?.x)
                ? prizeVisual.spine.x
                : blocker.rect?.x + (blocker.rect?.width ?? 0) / 2;
            const effectY = Number.isFinite(prizeVisual?.spine?.y)
                ? prizeVisual.spine.y + 40
                : blocker.rect?.y + (blocker.rect?.height ?? 0) / 2;
            this.scene?.effectsManager?.playNormalTurnOffEffect?.(effectX, effectY);
            blocker.destroy();
        }
        if (clearedAnyPrize) {
            soundManager.playSound("sfx/lootbox-puff/crystal-collect-swoosh");
        }
    }

    destroyAllActiveBlockers() {
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0) {
                continue;
            }
            // Apply lethal damage through normal blocker logic so health reaches 0 and
            // zombie visuals die with their configured animations.
            const lethalDamage = Math.max(1, Math.floor(Number(blocker.health) || 1));
            blocker.applyHit?.(null, lethalDamage);
        }
    }

    clearAllZombieVisuals() {
        for (const blocker of this.blockers) {
            if (!blocker?.zombies?.length) continue;
            for (const visual of blocker.zombies) {
                if (!visual || visual.destroyed) continue;
                visual.destroy?.();
            }
            blocker.zombies = [];
        }
    }

    startDiscreteMoveTween(totalDy, baseY, durationMs = DISCRETE_MOVE_DURATION_MS) {
        if (!Number.isFinite(totalDy) || totalDy <= 0) return;
        this.discreteMoveTween?.remove?.();
        this.discreteMoveTween = null;
        let previousDy = 0;
        const applyDy = (nextDy) => {
            const deltaDy = nextDy - previousDy;
            if (!Number.isFinite(deltaDy) || Math.abs(deltaDy) < 1e-6) {
                previousDy = nextDy;
                return;
            }
            previousDy = nextDy;
            for (const blocker of this.blockers) {
                blocker?.translateBy?.(deltaDy);
            }
            this.scrollOffsetY += deltaDy;
            this.spawnReadyBlockers();
        };
        const tweenManager = this.scene?.tweens;
        if (!tweenManager?.addCounter) {
            applyDy(totalDy);
            this.consumePrizeBlockersAtBase(baseY);
            return;
        }
        this.discreteMoveTween = tweenManager.addCounter({
            from: 0,
            to: totalDy,
            duration: Math.max(0, Number(durationMs) || DISCRETE_MOVE_DURATION_MS),
            ease: "Sine.easeInOut",
            onUpdate: (tween) => {
                applyDy(tween.getValue());
            },
            onComplete: () => {
                this.consumePrizeBlockersAtBase(baseY);
                this.discreteMoveTween = null;
            },
        });
    }

    consumePrizeBlockersAtBase(baseY) {
        if (!Number.isFinite(baseY)) return;
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.isPrize) continue;
            if (blocker.getBottomY() >= baseY) {
                const prizeVisual = blocker.zombies?.find((visual) => visual?.spine?.active);
                const effectX = Number.isFinite(prizeVisual?.spine?.x)
                    ? prizeVisual.spine.x
                    : blocker.rect?.x + (blocker.rect?.width ?? 0) / 2;
                const effectY = Number.isFinite(prizeVisual?.spine?.y)
                    ? prizeVisual.spine.y + 40
                    : blocker.rect?.y + (blocker.rect?.height ?? 0) / 2;
                this.scene?.effectsManager?.playNormalTurnOffEffect?.(effectX, effectY);
                blocker.destroy();
            }
        }
    }

    getCollisionSegments() {
        const width = screenUtils.getDesignWidth();
        const height = screenUtils.getDesignHeight();
        const metrics = this.grid.getMetrics();
        const segments = [
            { start: { x: 0, y: metrics.gridTop }, end: { x: width, y: metrics.gridTop }, type: "top" },
            { start: { x: 0, y: metrics.gridTop }, end: { x: 0, y: height }, type: "left" },
            { start: { x: width, y: metrics.gridTop }, end: { x: width, y: height }, type: "right" },
        ];

        for (const blocker of this.blockers) {
            segments.push(...blocker.getCollisionSegments());
        }

        return segments;
    }

    getCollisionBodies() {
        const bodies = [];
        for (const blocker of this.blockers) {
            const body = blocker?.getCollisionBody?.();
            if (body) {
                bodies.push(body);
            }
        }
        return bodies;
    }

    applyBlockerHit(blockerIndex, hitPoint, damage = 1) {
        const blocker = this.blockers[blockerIndex];
        if (!blocker) return { destroyed: false, damaged: false };
        const hitResult = blocker.applyHit(hitPoint, damage);
        if (hitResult?.destroyed) {
            soundManager.playDestroyedBlockSound();
        }
        return hitResult;
    }

    getPendingBoostersPrizeOpenDelayMs() {
        let maxRemainingMs = 0;
        for (const blocker of this.blockers) {
            if (!blocker?.getBoostersPrizeOpenRemainingDelayMs) continue;
            const remainingMs = Number(blocker.getBoostersPrizeOpenRemainingDelayMs());
            if (Number.isFinite(remainingMs)) {
                maxRemainingMs = Math.max(maxRemainingMs, remainingMs);
            }
        }
        return maxRemainingMs;
    }

    finalizeDestroyedBoostersPrizeVisuals() {
        for (const blocker of this.blockers) {
            blocker?.finalizeDestroyedBoostersPrizeVisuals?.();
        }
    }

    getBlockerCenter(blockerIndex) {
        const blocker = this.blockers[blockerIndex];
        if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.rect) {
            return null;
        }
        return {
            x: blocker.rect.x + blocker.rect.width / 2,
            y: blocker.rect.y + blocker.rect.height / 2,
        };
    }

    getRandomActiveBlockerTarget() {
        const candidates = [];
        for (const blocker of this.blockers) {
            if (!blocker || blocker.destroyed || blocker.health <= 0 || !blocker.rect) {
                continue;
            }
            candidates.push({
                blockerIndex: blocker.index,
                x: blocker.rect.x + blocker.rect.width / 2,
                y: blocker.rect.y + blocker.rect.height / 2,
            });
        }
        if (candidates.length === 0) {
            return null;
        }
        const randomIndex = Math.floor(Math.random() * candidates.length);
        return candidates[randomIndex] ?? null;
    }

    destroy() {
        this.discreteMoveTween?.remove?.();
        this.discreteMoveTween = null;
        for (const blocker of this.blockers) {
            blocker?.destroy?.();
        }
        this.blockers = [];
        this.pendingSpawnEntries = [];
        this.scrollOffsetY = 0;
        this.freezeVisualsUntilMovement = true;
        this.isExternallyPaused = false;
        this.destroyedShotBallCount = 0;
        this.moveDownStepCount = 0;
        this.lastBossIntroSoundLevel = null;
    }

    onShotBallDestroyed() {
        this.destroyedShotBallCount += 1;
    }

    getCurrentMoveSpeedMultiplier() {
        return 1 + this.destroyedShotBallCount * BLOCKER_SPEED_GAIN_PER_DESTROYED_SHOT_BALL;
    }

    getMoveDownStepCount() {
        return this.moveDownStepCount;
    }

    getCurrentLevelsModeLevel() {
        const completedBands = Math.max(0, Math.floor(this.moveDownStepCount / GRID_ROWS));
        return completedBands + 1;
    }

    hasActiveBossBlocker() {
        return this.blockers.some(
            blocker => blocker
                && !blocker.destroyed
                && blocker.health > 0
                && typeof blocker.isBossBlock === "function"
                && blocker.isBossBlock(),
        );
    }

    scheduleBossLevelIntroSoundIfNeeded(delayMs = 200) {
        if (this.getGameMode() !== "levels") {
            return;
        }
        const currentLevel = this.getCurrentLevelsModeLevel();
        if (this.lastBossIntroSoundLevel === currentLevel) {
            return;
        }
        const delay = Math.max(0, Number(delayMs) || 0);
        this.scene?.time?.delayedCall(delay, () => {
            if (this.getGameMode() !== "levels") {
                return;
            }
            if (this.lastBossIntroSoundLevel === currentLevel) {
                return;
            }
            if (this.getCurrentLevelsModeLevel() !== currentLevel) {
                return;
            }
            if (!this.hasActiveBossBlocker()) {
                return;
            }
            soundManager.playSound("sfx/zombie-boss-2");
            this.lastBossIntroSoundLevel = currentLevel;
        });
    }

    spawnReadyBlockers() {
        if (!this.pendingSpawnEntries.length) return;
        const cellHeight = this.grid.getMetrics().cellHeight;
        const remaining = [];
        for (const entry of this.pendingSpawnEntries) {
            // Spawn when any occupied cell reaches grid row 0 (enters the map).
            const maxRelativeRow = entry.relativeCells.reduce((maxRow, [, dr]) => Math.max(maxRow, Number(dr) || 0), 0);
            const firstVisibleRow = entry.anchorRow + maxRelativeRow;
            const spawnAtScrollY = Math.max(0, -firstVisibleRow * cellHeight);
            const shouldSpawn = this.scrollOffsetY + 1e-6 >= spawnAtScrollY;
            if (shouldSpawn) {
                const blocker = this.createBlockerFromEntry(entry);
                this.blockers.push(blocker);
            } else {
                remaining.push(entry);
            }
        }
        this.pendingSpawnEntries = remaining;
    }

    createBlockerFromEntry(entry) {
        const absoluteCells = toAbsoluteOccupiedCells(entry.anchorCol, entry.anchorRow, entry.relativeCells);
        const cellRects = absoluteCells.map(({ col, row }) => this.getCellRectFromGridCoords(col, row));
        const rect = unionBoundingRect(cellRects);
        const boundarySegments = this.buildBoundarySegments(absoluteCells, cellRects);
        const blocker = new BlockerEntity(this.scene, {
            rect,
            cellRects,
            relativeCells: entry.relativeCells,
            health: entry.health,
            boundarySegments,
            index: this.blockers.length,
            shapeId: entry.shapeId,
            prize: entry.prize,
            zombieType: entry.zombieType,
        });
        if (this.scrollOffsetY > 0) {
            blocker.translateBy(this.scrollOffsetY);
        }
        if (this.shouldPauseVisuals()) {
            blocker.pauseSpineAnimations?.();
        } else {
            blocker.resumeSpineAnimations?.();
        }
        return blocker;
    }

    shouldPauseVisuals() {
        return this.freezeVisualsUntilMovement || this.isExternallyPaused;
    }

    applyVisualPauseState(options = null) {
        const shouldPause = this.shouldPauseVisuals();
        for (const blocker of this.blockers) {
            if (shouldPause) {
                blocker?.pauseSpineAnimations?.(options);
            } else {
                blocker?.resumeSpineAnimations?.();
            }
        }
    }

    pauseSpineAnimations(options = null) {
        this.isExternallyPaused = true;
        this.applyVisualPauseState(options);
    }

    resumeSpineAnimations() {
        this.isExternallyPaused = false;
        this.applyVisualPauseState();
    }

    getCellRectFromGridCoords(col, row) {
        const metrics = this.grid.getMetrics();
        return {
            x: metrics.gridLeft + col * metrics.cellWidth,
            y: metrics.gridTop + row * metrics.cellHeight,
            width: metrics.cellWidth,
            height: metrics.cellHeight,
        };
    }

    buildBoundarySegments(absoluteCells, cellRects) {
        const toKey = (col, row) => `${col},${row}`;
        const occupied = new Set(absoluteCells.map(({ col, row }) => toKey(col, row)));
        const rectByKey = new Map();
        for (let i = 0; i < absoluteCells.length; i++) {
            const { col, row } = absoluteCells[i];
            rectByKey.set(toKey(col, row), cellRects[i]);
        }
        const segments = [];
        for (const { col, row } of absoluteCells) {
            const rect = rectByKey.get(toKey(col, row));
            const left = rect.x;
            const right = rect.x + rect.width;
            const top = rect.y;
            const bottom = rect.y + rect.height;
            if (!occupied.has(toKey(col - 1, row))) {
                segments.push({ start: { x: left, y: top }, end: { x: left, y: bottom } });
            }
            if (!occupied.has(toKey(col + 1, row))) {
                segments.push({ start: { x: right, y: top }, end: { x: right, y: bottom } });
            }
            if (!occupied.has(toKey(col, row - 1))) {
                segments.push({ start: { x: left, y: top }, end: { x: right, y: top } });
            }
            if (!occupied.has(toKey(col, row + 1))) {
                segments.push({ start: { x: left, y: bottom }, end: { x: right, y: bottom } });
            }
        }
        return segments;
    }
}
