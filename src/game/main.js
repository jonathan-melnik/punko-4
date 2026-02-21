import Phaser from "phaser";
import "../mraid.js";
import GameScene from "./scene.js";
import { createPhaserConfig, setupMraidEvents } from "../phaser-config.js";
import { assets, currentSkin } from "../assets-base64";
import { getCommonAssetPath } from "../config/skin-config.js";

// assets
window.assets = assets;
window.currentSkin = currentSkin;
window.asset = function (fileName) {
    const assetData = window.assets[fileName];
    if (!assetData) {
        throw new Error(`Asset not found: "${fileName}". Check if the file exists and was included in asset generation.`);
    }
    return `data:${assetData.mime};base64,${assetData.data}`;
};
// -------------------------------------------------
// Main Entry Point
// -------------------------------------------------

async function loadLilitaFont() {
    // Load Lilita One from base64 assets (no network)
    const url = window.asset(getCommonAssetPath("fonts/LilitaOne-Regular.ttf"));
    const face = new FontFace("Lilita One", `url(${url}) format('truetype')`, {
        style: "normal",
        weight: "400",
        display: "swap",
    });
    await face.load();
    document.fonts.add(face);
    // Ensure the font is fully ready and measurable before rendering text
    await document.fonts.ready;
    await document.fonts.load(`1em "Lilita One"`);
}

function initGame() {
    // Get initial viewport size (single source of truth)
    const initialSize = getViewportSize();
    const config = createPhaserConfig(initialSize, GameScene);
    const game = new Phaser.Game(config);

    // Setup resize handler - uses getViewportSize() as single source of truth
    function resizeGame() {
        // Use requestAnimationFrame to ensure browser has finished updating viewport
        requestAnimationFrame(() => {
            // Update CSS custom property for viewport height (accounts for mobile browser UI)
            document.documentElement.style.setProperty("--vh", window.innerHeight * 0.01 + "px");

            // Get fresh viewport size from single source of truth
            const newSize = getViewportSize();

            // Resize Phaser canvas to match new viewport
            game.scale.setGameSize(newSize.viewportWidth, newSize.viewportHeight);

            // Update scene if it exists
            const scene = game.scene.getScene("GameScene");
            if (scene && scene.onViewportSizeChanged) {
                scene.onViewportSizeChanged(newSize.viewportWidth, newSize.viewportHeight);
            }
        });
    }

    // Setup MRAID event listeners (they just trigger resizeGame, which uses getViewportSize)
    setupMraidEvents(resizeGame);

    // Setup browser resize listener (for local testing and non-MRAID environments)
    if (!window.mraid) {
        window.addEventListener("resize", resizeGame);
    }
}

// -------------------------------------------------
// MRAID-compliant initialization: wait for MRAID ready
async function startGame() {
    // Ensure Lilita One is available before creating any text
    try {
        await loadLilitaFont();
    } catch (e) {
        // Proceed even if font fails to load; text will fall back
        // but this should not happen since we load from local data URL
    }

    // Wait for MRAID to be ready before initializing
    // MRAID requirement: wait for ready event or confirm getState() is not 'loading'
    // This works with all major ad networks (AppLovin, Facebook, Moloco, AdWords, IronSource, Unity, Mintegral)
    if (window.mraid) {
        const state = window.mraid.getState ? window.mraid.getState() : null;

        // MRAID requirement: proceed if state is not 'loading'
        // Don't check mraid.ready as it may be undefined in real MRAID implementations
        if (state && state !== "loading") {
            initGame();
        } else if (state === "loading" && window.mraid.addEventListener) {
            // Listen for MRAID ready event
            window.mraid.addEventListener("ready", async () => {
                initGame();
            });
        } else {
            // If we can't determine state or no addEventListener, proceed anyway
            setTimeout(initGame, 50);
        }
    } else {
        // Fallback: initialize after a short delay if MRAID isn't available
        setTimeout(initGame, 50);
    }
}

/**
 * Returns canvas size (logical × resolution) for use with Phaser.
 * Uses MRAID getMaxSize() when available, otherwise window dimensions.
 */
function getViewportSize() {
    // Get logical size from MRAID or window
    let logicalWidth = window.innerWidth;
    let logicalHeight = window.innerHeight;
    // Note: in mobile, innerWidth and innerHeight are small, for example iPhone 14 pro max is 430x932
    // That's because it uses a higher pixel ratio. That's why we need to multiply by the resolution

    if (window.mraid && window.mraid.getMaxSize) {
        const mraidSize = window.mraid.getMaxSize();
        if (mraidSize && mraidSize.width && mraidSize.height) {
            logicalWidth = mraidSize.width;
            logicalHeight = mraidSize.height;
        }
    }

    // Return canvas size (logical × resolution)
    const resolution = Math.min(window.devicePixelRatio || 1, 2); // capped at 2 for performance
    return {
        viewportWidth: logicalWidth * resolution,
        viewportHeight: logicalHeight * resolution,
    };
}

export default startGame;
