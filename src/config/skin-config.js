// -------------------------------------------------
// Skin Configuration - Manages current skin and asset path resolution
// -------------------------------------------------

import { currentSkin } from "../assets-base64.js";

// The current skin is determined at build time and embedded in assets-base64.js
// Default to "graveyard" if not available
export const SKIN = currentSkin || "graveyard";

// Background colors for each skin
export const SKIN_BACKGROUND_COLORS = {
    graveyard: "#254c8f", // Blue
    forest: "#3cb45c", // Green
    beach: "#e2ba6f",
    volcano: "#c1485e",
    city: "#939fa3",
};

/**
 * Get the asset path with skin prefix for skin-specific assets
 * @param {string} path - Asset path relative to skin folder (e.g., "spine/Buckethead Zombie.json")
 * @returns {string} Full asset path with skin prefix (e.g., "graveyard/spine/Buckethead Zombie.json")
 */
export function getSkinAssetPath(path) {
    return `${SKIN}/${path}`;
}

/**
 * Get the asset path for common assets (no skin prefix)
 * @param {string} path - Asset path relative to common folder (e.g., "fonts/LilitaOne-Regular.ttf")
 * @returns {string} Full asset path (e.g., "common/fonts/LilitaOne-Regular.ttf")
 */
export function getCommonAssetPath(path) {
    return `common/${path}`;
}

/**
 * Check if an asset path is a common asset
 * @param {string} path - Asset path to check
 * @returns {boolean} True if path starts with "common/"
 */
export function isCommonAsset(path) {
    return path.startsWith("common/");
}

/**
 * Get the background color for the current skin
 * @returns {string} Background color hex code
 */
export function getBackgroundColor() {
    return SKIN_BACKGROUND_COLORS[SKIN] || SKIN_BACKGROUND_COLORS.graveyard;
}
