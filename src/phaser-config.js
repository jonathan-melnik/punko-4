import Phaser from "phaser";
import { SpinePlugin } from "@esotericsoftware/spine-phaser-v4"; // although it's not used in the file, the import is required for the plugin to work
import SpineBase64Plugin from "./SpineBase64Plugin";
import TexturePackerAtlas64Plugin from "./TexturePackerAtlas64Plugin";
import { getBackgroundColor } from "./config/skin-config.js";
// -------------------------------------------------
// Phaser Configuration & Setup
// -------------------------------------------------

export function createPhaserConfig(viewportsize, sceneClass) {
    // Mipmap filter setting - make it accessible globally for SpineBase64Plugin
    const mipmapFilter = "LINEAR_MIPMAP_NEAREST"; //'NEAREST', 'LINEAR', 'NEAREST_MIPMAP_NEAREST', 'LINEAR_MIPMAP_NEAREST', 'NEAREST_MIPMAP_LINEAR' or 'LINEAR_MIPMAP_LINEAR'.
    window.renderSettings = { mipmapFilter };

    const config = {
        type: Phaser.AUTO,
        parent: "game-container",
        backgroundColor: getBackgroundColor(),
        scene: sceneClass,
        render: {
            antialias: true,
            antialiasGL: false,
            pixelArt: false,
            roundPixels: true,
            powerPreference: "high-performance",
            mipmapFilter: mipmapFilter,
        },
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: viewportsize.viewportWidth,
            height: viewportsize.viewportHeight,
        },
        plugins: {
            global: [
                {
                    key: "SpineBase64Plugin",
                    plugin: SpineBase64Plugin,
                    start: true,
                },
                {
                    key: "TexturePackerAtlas64Plugin",
                    plugin: TexturePackerAtlas64Plugin,
                    start: true,
                },
            ],
            scene: [
                {
                    key: "spine.SpinePlugin",
                    plugin: spine.SpinePlugin,
                    mapping: "spine",
                },
            ],
        },
    };

    return config;
}

/**
 * Sets up MRAID event listeners that trigger on resize.
 */
export function setupMraidEvents(onResize) {
    if (window.mraid && window.mraid.addEventListener) {
        // MRAID size change event (fires when ad container resizes)
        window.mraid.addEventListener("sizeChange", onResize);

        // MRAID orientation change event
        window.mraid.addEventListener("orientationChange", onResize);

        // MRAID state change event (track if ad expands, etc.)
        window.mraid.addEventListener("stateChange", onResize);
    }
}
