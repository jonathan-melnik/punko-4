// -------------------------------------------------
// Card Data - Centralized card information
// -------------------------------------------------

import { CardId } from "./enums.js";

export { CardId };

/** Card IDs that use placement/drag mode (ability cards) */
export const SpellCardIds = [
    CardId.Fireball,
    CardId.LightningBolt,
    CardId.VolleyOfArrows,
    CardId.Snowball,
];
/** Card IDs that use placement mode (tower cards) */
export const TowerCardIds = [CardId.Punko];
/** Default card cooldown: 2 minutes (ms) */
const CARD_COOLDOWN_DEFAULT_MS = 2 * 60 * 1000;

/**
 * Card data configuration
 * Each card has:
 * - id: Unique identifier for the card
 * - manaCost: Amount of mana required to use this card
 * - cooldownMs: Cooldown duration in milliseconds after use
 * - description: Text description of the card's effect
 * - assetKey: Asset key for the card image (ui/cards/...)
 * - name: Display name of the card
 */
const cardData = {};
cardData[CardId.Punko] = {
    id: CardId.Punko,
    name: "Punko".toUpperCase(),
    manaCost: 4,
    description: "Shoots arrows".toUpperCase(),
    assetKey: "punko-card",
    levels: [
        { cooldownMs: 500 },
        { cooldownMs: 400 },
        { cooldownMs: 300 },
        { cooldownMs: 250 },
        { cooldownMs: 200 },
    ],
};
cardData[CardId.Fireball] = {
    id: CardId.Fireball,
    name: "Fireball".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Burn enemies".toUpperCase(),
    assetKey: "fireball-card",
    levels: [
        { fireballs: 1, damage: 700 },
        { fireballs: 2, damage: 850 },
        { fireballs: 3, damage: 1000 },
    ],
};
cardData[CardId.LightningBolt] = {
    id: CardId.LightningBolt,
    name: "Lightning Bolt".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Strikes quickly".toUpperCase(),
    assetKey: "lightning-bolt-card",
    levels: [
        { damage: 800, radius: 35 },
        { damage: 1000, radius: 45 },
        { damage: 1200, radius: 55 },
    ],
};
cardData[CardId.VolleyOfArrows] = {
    id: CardId.VolleyOfArrows,
    name: "Volley Of Arrows".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Rain arrows".toUpperCase(),
    assetKey: "volley-of-arrows-card",
    levels: [
        { arrows: 1, fireIntervalMs: 2000, strikeRadius: 30, damage: 550, skinName: "mini", forcedHitSequence: [true, true, false] },
        { arrows: 1, fireIntervalMs: 1000, strikeRadius: 30, damage: 700, skinName: "mini", forcedHitSequence: [] },
        { arrows: 1, fireIntervalMs: 1000, strikeRadius: 55, damage: 900, skinName: "normal", forcedHitSequence: [] },
        { arrows: 1, fireIntervalMs: 1000, strikeRadius: 80, damage: 1100, skinName: "mega", forcedHitSequence: [] },
    ],
};
cardData[CardId.Snowball] = {
    id: CardId.Snowball,
    name: "Snowball".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Slows enemies".toUpperCase(),
    assetKey: "snowball-card",
    levels: [
        { damage: 20, slowStrength: 1, slowDurationMs: 10000 },
        { damage: 35, slowStrength: 1, slowDurationMs: 12000 },
        { damage: 50, slowStrength: 1, slowDurationMs: 14000 },
    ],
};
export { cardData };

/**
 * Get max level for a card (length of levels array).
 * @param {string} cardId - The card ID
 * @returns {number} Max level (0 if card has no levels)
 */
export function getMaxCardLevel(cardId) {
    const data = cardData[cardId];
    const levels = data?.levels;
    return levels?.length ?? 0;
}

/**
 * Get level config for a card. Level 1 = index 0; level is clamped to valid range.
 * @param {string} cardId - The card ID
 * @param {number} level - Player level (1-based)
 * @returns {Object|null} Level config object or null if card has no levels
 */
export function getCardLevelConfig(cardId, level) {
    const data = cardData[cardId];
    const levels = data?.levels;
    if (!levels || levels.length === 0) return null;
    const index = Math.max(0, Math.min(level - 1, levels.length - 1));
    return levels[index];
}

/**
 * Get card data by card ID
 * @param {string} cardId - The card ID
 * @returns {Object|null} Card data object or null if not found
 */
export function getCardData(cardId) {
    return cardData[cardId] || null;
}

/**
 * Get mana cost for a card
 * @param {string} cardId - The card ID
 * @returns {number} Mana cost (defaults to 0 if card not found)
 */
export function getCardManaCost(cardId) {
    const data = getCardData(cardId);
    return data ? data.manaCost : 0;
}

/**
 * Get cooldown duration in ms for a card
 * @param {string} cardId - The card ID
 * @returns {number} Cooldown in milliseconds (defaults to 2 minutes if card not found)
 */
export function getCardCooldownMs(cardId) {
    const data = getCardData(cardId);
    return data?.cooldownMs ?? CARD_COOLDOWN_DEFAULT_MS;
}
