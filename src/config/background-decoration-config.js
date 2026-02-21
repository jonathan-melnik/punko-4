// -------------------------------------------------
// Background Decoration Configuration - Defines decorations per skin
// -------------------------------------------------

import { SKIN } from "./skin-config.js";

/**
 * Background decoration configuration per skin
 * Each decoration entry contains:
 * - assetKey: The asset key to use (must exist in the skin's texture atlas)
 * - positions: Array of [x, y] coordinates in design-space (design width = 360, height = 760)
 * - scale: Scale factor for the decoration
 * - flipX: Optional boolean to flip the decoration horizontally
 */
export const BACKGROUND_DECORATION_CONFIG = {
    graveyard: [
        {
            assetKey: "tree-1",
            positions: [
                [10, 180],
                [30, 200],
                [50, 220],
                [350, 180],
                [330, 200],
                [310, 220],
            ],
            scale: 0.36,
        },
        {
            assetKey: "tree-2",
            positions: [
                [-4, 450],
                [350, 420],
            ],
            scale: 0.36,
        },
        {
            assetKey: "gravestone-1",
            positions: [[4, 345]],
            scale: 0.36,
            flipX: true,
        },
        {
            assetKey: "gravestone-1",
            positions: [
                [300, 275],
                [350, 295],
                [300, 345],
            ],
            scale: 0.36,
        },
        {
            assetKey: "gravestone-2",
            positions: [
                [10, 225],
                [350, 230],
            ],
            scale: 0.36,
        },
        {
            assetKey: "gravestone-3",
            positions: [
                [45, 280],
                [350, 380],
            ],
            scale: 0.36,
        },
        {
            assetKey: "gravestone-3",
            positions: [[65, 330]],
            scale: 0.36,
            flipX: true,
        },
    ],
    forest: [
        {
            assetKey: "tree-1",
            positions: [
                [11, 342],
                [337, 262],
                [320, 443],
            ],
            scale: 0.36,
        },
        {
            assetKey: "tree-2",
            positions: [[42, 362]],
            scale: 0.36,
        },
        {
            assetKey: "tree-3",
            positions: [[10, 385]],
            scale: 0.36,
        },
        {
            assetKey: "dirt",
            positions: [
                [338, 297],
                [14, 500],
            ],
            scale: 0.36,
        },
        {
            assetKey: "trunk-1",
            positions: [[304, 280]],
            scale: 0.36,
        },
        {
            assetKey: "trunk-2",
            positions: [[12, 466]],
            scale: 0.36,
        },
        {
            assetKey: "skull-spike",
            positions: [
                [40, 451],
                [352, 439],
            ],
            scale: 0.36,
        },
        {
            assetKey: "sword",
            positions: [
                [40, 320],
                [335, 478],
            ],
            scale: 0.36,
        },
        {
            assetKey: "stones",
            positions: [[45, 487]],
            scale: 0.36,
        },
    ],
    beach: [
        {
            assetKey: "tree",
            positions: [
                [10, 180],
                [40, 210],
                [9, 241],
                [304, 405],
                [78, 500],
            ],
            scale: 0.36,
        },
        {
            assetKey: "parasol",
            positions: [
                [20, 434],
                [302, 510],
            ],
            scale: 0.36,
        },
        {
            assetKey: "surfboard",
            positions: [[351, 222]],
            scale: 0.36,
        },
        {
            assetKey: "bucket",
            positions: [
                [53, 400],
                [337, 238],
            ],
            scale: 0.36,
        },
        {
            assetKey: "stones",
            positions: [
                [335, 370],
                [128, 426],
            ],
            scale: 0.36,
        },
        {
            assetKey: "stars",
            positions: [
                [9, 365],
                [344, 310],
            ],
            scale: 0.36,
        },
    ],
    volcano: [
        {
            assetKey: "palm-tree",
            positions: [[10, 180]],
            scale: 0.36,
        },
        {
            assetKey: "palm-tree-2",
            positions: [[9, 241]],
            scale: 0.36,
        },
        {
            assetKey: "dead-tree",
            positions: [[330, 180]],
            scale: 0.36,
        },
        {
            assetKey: "bush",
            positions: [[50, 220]],
            scale: 0.36,
        },
        {
            assetKey: "plant",
            positions: [[60, 480]],
            scale: 0.36,
        },
        {
            assetKey: "flower",
            positions: [[181, 245]],
            scale: 0.36,
        },
        {
            assetKey: "stones",
            positions: [[25, 350]],
            scale: 0.36,
        },
        {
            assetKey: "big-stones",
            positions: [],
            scale: 0.36,
        },
        {
            assetKey: "fossil",
            positions: [[307, 488]],
            scale: 0.36,
        },
        {
            assetKey: "eggs",
            positions: [[323, 226]],
            scale: 0.36,
        },
        {
            assetKey: "lava",
            positions: [[48, 259]],
            scale: 0.36,
        },
        {
            assetKey: "lava-hole",
            positions: [[338, 445]],
            scale: 0.36,
        },
        {
            assetKey: "crack",
            positions: [[295, 418]],
            scale: 0.36,
        },
        {
            assetKey: "steps",
            positions: [[326, 144]],
            scale: 0.36,
        },
        {
            assetKey: "big-step",
            positions: [
                [50, 390],
                [12, 428],
            ],
            scale: 0.36,
        },
        {
            assetKey: "sign",
            positions: [],
            scale: 0.36,
        },
        {
            assetKey: "tire",
            positions: [[317, 365]],
            scale: 0.36,
        },
    ],
    city: [
        {
            assetKey: "building-1",
            positions: [
                [38, 338],
            ],
            scale: 0.36,
        },
        {
            assetKey: "building-2",
            positions: [
                [325, 421],
            ],
            scale: 0.36,
        },
        {
            assetKey: "tree-1",
            positions: [
            ],
            scale: 0.36,
        },
        {
            assetKey: "tree-2",
            positions: [
                [19, 445],
            ],
            scale: 0.36,
        },
        {
            assetKey: "traffic-lights",
            positions: [
                [340, 230],
            ],
            scale: 0.36,
        },
        {
            assetKey: "trashcan",
            positions: [
                [316, 234],
            ],
            scale: 0.36,
        },
        {
            assetKey: "trashcan-2",
            positions: [[69, 495]],
            scale: 0.36,
        },
        {
            assetKey: "manhole-cover",
            positions: [
            ],
            scale: 0.36,
        },
        {
            assetKey: "light",
            positions: [
                [82, 352],
            ],
            scale: 0.36,
        },
        {
            assetKey: "light",
            positions: [
                [282, 430],
            ],
            flipX: true,
            scale: 0.36,
        },
        {
            assetKey: "cone",
            positions: [
                [48, 455],
                [90, 455],
            ],
            scale: 0.36,
        },
        {
            assetKey: "wet-floor-sign",
            positions: [
                [70, 455],
            ],
            scale: 0.36,
        },
    ],
};

/**
 * Get decorations for the current skin
 * @returns {Array} Array of decoration configuration objects
 */
export function getDecorationsForCurrentSkin() {
    return BACKGROUND_DECORATION_CONFIG[SKIN] || BACKGROUND_DECORATION_CONFIG.graveyard;
}

/**
 * Get decorations for a specific skin
 * @param {string} skin - The skin name (e.g., "graveyard", "forest", "beach")
 * @returns {Array} Array of decoration configuration objects
 */
export function getDecorationsForSkin(skin) {
    return BACKGROUND_DECORATION_CONFIG[skin] || BACKGROUND_DECORATION_CONFIG.graveyard;
}
