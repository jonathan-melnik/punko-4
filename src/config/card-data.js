// -------------------------------------------------
// Card Data - Centralized card information
// -------------------------------------------------

import { CardId } from "./enums.js";

export { CardId };

/** Card IDs that use placement/drag mode (ability cards) */
export const SpellCardIds = [CardId.MagicShield];
/** Card IDs that use placement mode (tower cards) */
export const TowerCardIds = [CardId.Jack, CardId.Alien, CardId.Punko, CardId.Razor];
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
cardData[CardId.Jack] = {
    id: CardId.Jack,
    name: "Jack".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Sniperoni".toUpperCase(),
    assetKey: "jack-card",
    levels: [
        { idleDurationMs: 1000, lockDurationMs: 2000, shotCount: 1 },
        { idleDurationMs: 1000, lockDurationMs: 2000, shotCount: 3 },
        { idleDurationMs: 500, lockDurationMs: 1500, shotCount: 5 },
    ],
};
cardData[CardId.Alien] = {
    id: CardId.Alien,
    name: "Alien".toUpperCase(),
    manaCost: 4,
    cooldownMs: 1000,
    description: "Sniperoni".toUpperCase(),
    assetKey: "alien-card",
    levels: [
        { idleDurationMs: 1000, lockDurationMs: 2200, extraTargets: 0 },
        { idleDurationMs: 2200, lockDurationMs: 2200, extraTargets: 2 },
        { idleDurationMs: 2400, lockDurationMs: 2200, extraTargets: 5 },
    ],
};
cardData[CardId.Punko] = {
    id: CardId.Punko,
    name: "Punko".toUpperCase(),
    manaCost: 4,
    description: "Shoots arrows".toUpperCase(),
    assetKey: "punko-card",
    levels: [
        { cooldownMs: 500 },
        { cooldownMs: 300 },
        { cooldownMs: 200 },
    ],
};
cardData[CardId.Razor] = {
    id: CardId.Razor,
    name: "Razor".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Misilazos\npara todos\ny todas".toUpperCase(),
    assetKey: "razor-card",
    levels: [
        { volleyCount: 2, cooldownMs: 4000 },
        { volleyCount: 3, cooldownMs: 3000 },
        { volleyCount: 4, cooldownMs: 3000 },
    ],
};
cardData[CardId.MagicShield] = {
    id: CardId.MagicShield,
    name: "Magic Shield".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Blocks damage".toUpperCase(),
    assetKey: "magic-shield-card",
    levels: [
        { health: 100 },
        { health: 120 },
        { health: 150 },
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
