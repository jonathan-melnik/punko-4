// -------------------------------------------------
// Card Data - Centralized card information
// -------------------------------------------------

import { CardId } from "./enums.js";

export { CardId };

/** Card IDs that use placement/drag mode (ability cards) */
export const SpellCardIds = [CardId.MagicShield];
/** Card IDs that use placement mode (tower cards) */
export const TowerCardIds = [CardId.Sniper, CardId.Punko, CardId.Razor];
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
cardData[CardId.Sniper] = {
    id: CardId.Sniper,
    name: "Sniper".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Shoots arrows".toUpperCase(),
    assetKey: "sniper-card",
};
cardData[CardId.Punko] = {
    id: CardId.Punko,
    name: "Punko".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Shoots arrows".toUpperCase(),
    assetKey: "punko-card",
};
cardData[CardId.Razor] = {
    id: CardId.Razor,
    name: "Razor".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Shoots arrows".toUpperCase(),
    assetKey: "razor-card",
};
cardData[CardId.MagicShield] = {
    id: CardId.MagicShield,
    name: "Magic Shield".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Activates a magic shield that blocks base damage and pushes zombies back".toUpperCase(),
    assetKey: "magic-shield-card",
};
export { cardData };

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
