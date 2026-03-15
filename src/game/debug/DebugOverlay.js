// -------------------------------------------------
// DebugOverlay - Performance profiling, FPS meter, and debug UI
// -------------------------------------------------

import { gameConfig } from "../../config/game-config.js";
import { remotePerfSnapshot, remoteLog } from "../../utils/remote-logger.js";
import { screenUtils } from "../../utils/screen-utils.js";

export class DebugOverlay {
    constructor(scene) {
        this.scene = scene;
        this.positionDebugText = null;
        this.fpsText = null;
        this.perfText = null;
        this.timerText = null;
        this.showTimer = Boolean(gameConfig.debug?.showTimer);
        this.elapsedRunMs = 0;

        // Profiling state
        this.updateStartTime = 0;
        this.lastUpdateDuration = 0;
        this.subsystemTimings = {};
        this.smoothedUpdateTime = 0;
        this.smoothedRenderTime = 0;
        this.lastFrameEnd = 0;

        // Draw call counting via WebGL hook
        this.drawCallCount = 0;
        this.lastDrawCallCount = 0;
        this._hookDrawCalls();

        // Remote logging throttle (send every N frames)
        this.remoteLogFrameCounter = 0;
        this.remoteLogInterval = 60; // send every 60 frames (~1 second)

        // Running averages for smoother display
        this.avgUpdateTime = 0;
        this.avgRenderTime = 0;
        this.avgFrameTime = 0;
        this.smoothingFactor = 0.05; // lower = smoother, higher = more responsive

        if (gameConfig.debug?.showPosition) {
            this.positionDebugText = this.scene.textManager.addText({
                id: "position-debug",
                text: "x: 0, y: 0",
                x: 100,
                y: 0.05,
                fontSize: 30,
                fill: "#ffffff",
                strokeColor: "#000000",
                strokeThickness: 3,
                origin: { x: 0.5, y: 0 },
                depth: 10000,
                isUI: true,
                scale: 0.5,
            });
        }

        if (gameConfig.debug?.showFps) {
            this.fpsText = this.scene.textManager.addText({
                id: "fps-debug",
                text: "FPS: 0",
                x: 0,
                y: 0,
                fontSize: 30,
                fill: "#00ff00",
                strokeColor: "#000000",
                strokeThickness: 2,
                origin: { x: 0, y: 0 },
                depth: 10000,
                isUI: true,
                scale: 0.5,
            });
        }

        if (gameConfig.debug?.showPerfProfiler) {
            this.perfText = this.scene.textManager.addText({
                id: "perf-debug",
                text: "Profiler loading...",
                x: 0,
                y: 18,
                fontSize: 22,
                fill: "#ffff00",
                strokeColor: "#000000",
                strokeThickness: 2,
                origin: { x: 0, y: 0 },
                depth: 10000,
                isUI: true,
                scale: 0.5,
            });
        }

        this._createOrDestroyTimerText();
        this._bindTimerToggleHotkey();
    }

    /**
     * Call at the START of scene.update() to begin measuring CPU time
     */
    beginUpdateProfile() {
        this.updateStartTime = performance.now();
        this.subsystemTimings = {};
    }

    /**
     * Measure a named subsystem within update().
     * Usage: const end = debugOverlay.beginSubsystem("enemies"); ... end();
     * @param {string} name
     * @returns {Function} call this to end the measurement
     */
    beginSubsystem(name) {
        const start = performance.now();
        return () => {
            this.subsystemTimings[name] = performance.now() - start;
        };
    }

    /**
     * Call at the END of scene.update() to finish measuring CPU time
     */
    endUpdateProfile() {
        this.lastUpdateDuration = performance.now() - this.updateStartTime;
    }

    update(time, delta) {
        const now = performance.now();

        if (!this.scene.isPaused) {
            this.elapsedRunMs += delta;
        }

        // Calculate render time estimate: time between end of last update and start of this update
        // This is an approximation — the GPU work happens between update() calls
        if (this.lastFrameEnd > 0) {
            const sinceLastUpdateEnd = now - this.lastFrameEnd;
            // Render time ≈ frame interval minus update time of current frame
            // Better estimate: gap between end of last update and start of this update
            const rawRenderTime = Math.max(0, sinceLastUpdateEnd - this.lastUpdateDuration);
            this.avgRenderTime += this.smoothingFactor * (rawRenderTime - this.avgRenderTime);
        }

        // Smooth the update time
        this.avgUpdateTime += this.smoothingFactor * (this.lastUpdateDuration - this.avgUpdateTime);
        this.avgFrameTime += this.smoothingFactor * (delta - this.avgFrameTime);

        if (gameConfig.debug?.showFps && this.fpsText) {
            const fps = Math.round(this.scene.game.loop.actualFps);
            this.fpsText.setText(`FPS: ${fps}`);
        }

        if (gameConfig.debug?.showPosition && this.positionDebugText) {
            const pointer = this.scene.input.activePointer;
            const worldX = pointer.worldX ?? pointer.x;
            const worldY = pointer.worldY ?? pointer.y;
            this.positionDebugText.setText(`x: ${Math.round(worldX)}, y: ${Math.round(worldY)}`);
        }

        // Snapshot and reset draw call counter (counted since last frame)
        this.lastDrawCallCount = this.drawCallCount;
        this.drawCallCount = 0;

        if (gameConfig.debug?.showPerfProfiler && this.perfText) {
            const drawCalls = this.lastDrawCallCount;
            const gameObjectCount = this.scene.children?.length ?? "N/A";
            const textureCount = this.scene.textures?.list ? Object.keys(this.scene.textures.list).length : "N/A";

            // Count specific object types
            const enemies = this.scene.enemyManager?.getEnemies?.()?.length ?? 0;
            const spineCount = this._countSpines();

            // Build subsystem breakdown string
            let subsystemStr = "";
            const sortedSubs = Object.entries(this.subsystemTimings).sort((a, b) => b[1] - a[1]);
            for (const [name, ms] of sortedSubs) {
                subsystemStr += `\n  ${name}: ${ms.toFixed(1)}ms`;
            }

            const lines = [
                `Update: ${this.avgUpdateTime.toFixed(1)}ms | Render: ${this.avgRenderTime.toFixed(1)}ms`,
                `Frame: ${this.avgFrameTime.toFixed(1)}ms | Draws: ${drawCalls}`,
                `Objects: ${gameObjectCount} | Textures: ${textureCount}`,
                `Enemies: ${enemies} | Spines: ${spineCount}`,
                `Version: "Hola"`,
            ];

            if (subsystemStr) {
                lines.push(`─ Subsystems ─${subsystemStr}`);
            }

            // Color the text based on bottleneck
            if (this.avgUpdateTime > this.avgRenderTime * 1.5) {
                this.perfText.setColor("#ff6666"); // Red = CPU bound
            } else if (this.avgRenderTime > this.avgUpdateTime * 1.5) {
                this.perfText.setColor("#6699ff"); // Blue = GPU bound
            } else {
                this.perfText.setColor("#ffff00"); // Yellow = balanced
            }

            this.perfText.setText(lines.join("\n"));
        }

        if (this.showTimer && this.timerText) {
            this.timerText.setText(this._formatElapsedTime(this.elapsedRunMs));
        }

        // Remote logging
        if (gameConfig.remoteLogUrl) {
            this.remoteLogFrameCounter++;
            if (this.remoteLogFrameCounter >= this.remoteLogInterval) {
                this.remoteLogFrameCounter = 0;
                remotePerfSnapshot({
                    fps: Math.round(this.scene.game.loop.actualFps),
                    frameTime: parseFloat(this.avgFrameTime.toFixed(1)),
                    updateTime: parseFloat(this.avgUpdateTime.toFixed(2)),
                    renderTime: parseFloat(this.avgRenderTime.toFixed(2)),
                    drawCalls: this.lastDrawCallCount,
                    gameObjectCount: this.scene.children?.length ?? -1,
                    textureCount: this.scene.textures?.list ? Object.keys(this.scene.textures.list).length : -1,
                    enemyCount: this.scene.enemyManager?.getEnemies?.()?.length ?? 0,
                    spineCount: this._countSpines(),
                    subsystems: { ...this.subsystemTimings },
                });
            }
        }

        // Store when this update ended (for render time estimation next frame)
        // This gets overwritten by endUpdateProfile(), but we set it here as fallback
        this.lastFrameEnd = performance.now();
    }

    _bindTimerToggleHotkey() {
        const keyboard = this.scene.input?.keyboard;
        if (!keyboard) return;

        this._onToggleTimerKeyDown = event => {
            if (event?.repeat) return;
            this.toggleTimer();
        };

        keyboard.on("keydown-T", this._onToggleTimerKeyDown);
        this.scene.events.once("shutdown", () => {
            keyboard.off("keydown-T", this._onToggleTimerKeyDown);
        });
    }

    toggleTimer() {
        this.showTimer = !this.showTimer;
        this._createOrDestroyTimerText();
    }

    _createOrDestroyTimerText() {
        if (this.showTimer) {
            if (this.timerText) return;
            this.timerText = this.scene.textManager.addText({
                id: "timer-debug",
                text: "00:00.0",
                x: screenUtils.getDesignCenterX(),
                y: 0,
                fontSize: 22,
                fill: "#00ffff",
                strokeColor: "#000000",
                strokeThickness: 2,
                origin: { x: 0.5, y: 0 },
                depth: 10000,
                isUI: true,
                scale: 0.5,
            });
            return;
        }

        if (this.timerText) {
            this.timerText.destroy();
            this.timerText = null;
        }
    }

    _formatElapsedTime(totalMs) {
        const safeMs = Math.max(0, totalMs);
        const totalSeconds = safeMs / 1000;
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = Math.floor(totalSeconds % 60);
        const tenths = Math.floor((safeMs % 1000) / 100);
        return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
    }

    /**
     * Hook into WebGL draw calls to count them per frame.
     * Wraps gl.drawElements, gl.drawArrays, gl.drawElementsInstanced, gl.drawArraysInstanced.
     */
    _hookDrawCalls() {
        const renderer = this.scene.game.renderer;
        const gl = renderer?.gl;
        if (!gl) return; // Canvas renderer, no GL context

        const self = this;
        const wrapDraw = (original, name) => {
            return function (...args) {
                self.drawCallCount++;
                return original.apply(this, args);
            };
        };

        if (gl.drawElements) gl.drawElements = wrapDraw(gl.drawElements, "drawElements");
        if (gl.drawArrays) gl.drawArrays = wrapDraw(gl.drawArrays, "drawArrays");
        if (gl.drawElementsInstanced) gl.drawElementsInstanced = wrapDraw(gl.drawElementsInstanced, "drawElementsInstanced");
        if (gl.drawArraysInstanced) gl.drawArraysInstanced = wrapDraw(gl.drawArraysInstanced, "drawArraysInstanced");
    }

    _countSpines() {
        let count = 0;
        if (this.scene.children?.list) {
            for (const child of this.scene.children.list) {
                if (child.type === "SpineGameObject" || child.constructor?.name?.includes("Spine")) {
                    count++;
                }
            }
        }
        return count;
    }
}
