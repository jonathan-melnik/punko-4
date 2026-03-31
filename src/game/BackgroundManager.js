// -------------------------------------------------
// Background Manager - Handles map area and background assets
// Bakes static decorations into a single RenderTexture to minimize draw calls.
// -------------------------------------------------

import { screenUtils } from "../utils/screen-utils.js";
import { getDecorationsForCurrentSkin } from "../config/background-decoration-config.js";
import { gameConfig } from "../config/game-config.js";
import { WORLD_DEPTH } from "../config/depth-config.js";
import { eventBus, events } from "./events/eventBus.js";

export class BackgroundManager {
    constructor(scene) {
        this.scene = scene;
        this.base = null;
        this.graveyardFog = null;
        this.grid = null;
        this.placeholder = null;
        this.miscAssets = []; // For filling surrounding areas
        this.bakedBackground = null; // RenderTexture for static background
    }

    create() {
        // Define all background assets in a configuration array
        // Positions are in design-space coordinates (design width = 360, height = 760)
        const designCenterX = screenUtils.getDesignCenterX();
        const designCenterY = screenUtils.getDesignCenterY();

        // Create all the sprites that will be baked (temporarily)
        const tempSprites = [];

        // Floor
        const floor = this.scene.imageManager.addImageWithConfig({
            assetKey: "floor",
            x: designCenterX,
            y: designCenterY - 90,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.BACKGROUND,
            scale: 0.72,
        });
        if (floor) tempSprites.push(floor);

        // this.map_fog_left = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "map-fog-left",
        //     x: designCenterX - 270,
        //     y: designCenterY + 50,
        //     origin: { x: 0.5, y: 0.5 },
        //     depth: 10,
        //     scale: 0.9, // 0.312 * 2.0 (texture was scaled to 50% in atlas)
        // });

        // if (this.map_fog_left) tempSprites.push(this.map_fog_left);
        // this.map_fog_right = this.scene.imageManager.addImageWithConfig({
        //     assetKey: "map-fog-right",
        //     x: designCenterX + 260,
        //     y: designCenterY + 50,
        //     origin: { x: 0.5, y: 0.5 },
        //     depth: 10,
        //     scale: 0.9, // 0.312 * 2.0 (texture was scaled to 50% in atlas)
        // });
        // if (this.map_fog_right) tempSprites.push(this.map_fog_right);

        // Decorations
        // const decorations = getDecorationsForCurrentSkin();
        // for (const decoration of decorations) {
        //     for (const position of decoration.positions) {
        //         const asset = this.scene.imageManager.addImageWithConfig({
        //             assetKey: decoration.assetKey,
        //             x: position[0],
        //             y: position[1],
        //             origin: { x: 0.5, y: 0.5 },
        //             depth: 0,
        //             scale: decoration.scale ?? 1,
        //             flipX: decoration.flipX ?? false,
        //         });
        //         if (asset) tempSprites.push(asset);
        //     }
        // }

        this.base = this.scene.imageManager.addImageWithConfig({
            assetKey: "base",
            x: designCenterX,
            y: designCenterY + 188 + gameConfig.baseAreaOffsetY,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.BASE,
            scale: 0.8,
        });

        this.map_fog_top = this.scene.imageManager.addImageWithConfig({
            assetKey: "map-fog-top",
            x: designCenterX,
            y: designCenterY - 395,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.MAP_FOG,
            scale: 0.9, // 0.312 * 2.0 (texture was scaled to 50% in atlas)
        });
    }

    /**
     * Bake the floor + all decoration sprites into a single RenderTexture.
     * After baking, the individual sprites are destroyed — only the baked image remains.
     * This turns ~20 draw calls into 1.
     */
    _createBakedBackground(designCenterX, designCenterY) {
        const designW = screenUtils.getDesignWidth();
        const designH = screenUtils.getDesignHeight();
        // Offset so content is centered in the 2x texture (avoids left/top clipping)
        const offsetX = designW / 2;
        const offsetY = designH / 2;

        // Create all the sprites that will be baked (temporarily)
        const tempSprites = [];

        // Floor
        const floor = this.scene.imageManager.addImageWithConfig({
            assetKey: "floor",
            x: designCenterX,
            y: designCenterY - 90,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.BACKGROUND,
            scale: 0.72,
        });
        if (floor) tempSprites.push(floor);

        this.map_fog_left = this.scene.imageManager.addImageWithConfig({
            assetKey: "map-fog-left",
            x: designCenterX - 290,
            y: designCenterY + 50,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.MAP_FOG,
            scale: 0.9, // 0.312 * 2.0 (texture was scaled to 50% in atlas)
        });

        if (this.map_fog_left) tempSprites.push(this.map_fog_left);
        this.map_fog_right = this.scene.imageManager.addImageWithConfig({
            assetKey: "map-fog-right",
            x: designCenterX + 290,
            y: designCenterY + 50,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.MAP_FOG,
            scale: 0.9, // 0.312 * 2.0 (texture was scaled to 50% in atlas)
        });
        if (this.map_fog_right) tempSprites.push(this.map_fog_right);

        // Decorations
        const decorations = getDecorationsForCurrentSkin();
        for (const decoration of decorations) {
            for (const position of decoration.positions) {
                const asset = this.scene.imageManager.addImageWithConfig({
                    assetKey: decoration.assetKey,
                    x: position[0],
                    y: position[1],
                    origin: { x: 0.5, y: 0.5 },
                    depth: WORLD_DEPTH.BACKGROUND,
                    scale: decoration.scale ?? 1,
                    flipX: decoration.flipX ?? false,
                });
                if (asset) tempSprites.push(asset);
            }
        }
    }

    addFillerAsset(x, y, assetKey, scale = 1, flipX = false) {
        // Let imageManager auto-detect which atlas contains the asset
        const asset = this.scene.imageManager.addImageWithConfig({
            assetKey: assetKey,
            x: x,
            y: y,
            origin: { x: 0.5, y: 0.5 },
            depth: WORLD_DEPTH.BACKGROUND, // Between base and fog
            scale: scale,
            flipX: flipX,
        });
        if (asset) {
            this.miscAssets.push(asset);
        }
        return asset;
    }

    /**
     * Flash the graveyardBase red to indicate the player is being hit
     */
    flashRed() {
        if (!this.base || !this.scene) {
            return;
        }

        // Stop any existing timers
        if (this.base.flashTimer) {
            this.scene.time.removeEvent(this.base.flashTimer);
        }
        if (this.base.rumbleTimer) {
            this.scene.time.removeEvent(this.base.rumbleTimer);
        }

        // Store original position
        const originalX = this.base.x;
        const originalY = this.base.y;

        // Immediately tint to red
        this.base.setTint(0xff0000);

        // Add rumble effect - shake the base sprite
        const rumbleDuration = 100;
        const rumbleIntensity = 8;
        const rumbleFrequency = 30;
        const shakeInterval = 1000 / rumbleFrequency;
        const numShakes = Math.ceil(rumbleDuration / shakeInterval);
        let shakeCount = 0;

        const performShake = () => {
            if (!this.base) {
                return;
            }

            // Generate random offset within intensity range
            const offsetX = (Math.random() - 0.5) * 2 * rumbleIntensity;
            // const offsetY = (Math.random() - 0.5) * 2 * rumbleIntensity;

            // Apply shake offset
            this.base.setPosition(originalX + offsetX, originalY);

            shakeCount++;

            // On the last shake, restore original position
            if (shakeCount >= numShakes) {
                this.base.setPosition(originalX, originalY);
                this.base.rumbleTimer = null;
            }
        };

        // Perform first shake immediately
        performShake();

        // Schedule remaining shakes
        if (numShakes > 1) {
            this.base.rumbleTimer = this.scene.time.addEvent({
                delay: shakeInterval,
                repeat: numShakes - 2,
                callback: performShake,
            });
        }

        // Clear tint after 100ms
        this.base.flashTimer = this.scene.time.delayedCall(100, () => {
            if (this.base) {
                this.base.clearTint();
                this.base.flashTimer = null;
            }
        });
    }
}
