// -------------------------------------------------
// Damage Config - Central source of truth for Punko and spell damage.
// -------------------------------------------------

import { CardId } from "./enums.js";

export const PUNKO_BASE_DAMAGE = 200;

export const SPELL_DAMAGE_BY_LEVEL = {
    [CardId.Fireball]: [900, 1200, 1800],
    [CardId.LightningBolt]: [900, 1200, 1800],
    [CardId.VolleyOfArrows]: [550, 700, 1300, 1800],
    [CardId.Snowball]: [200, 350, 500],
};

export function getPunkoBaseDamage() {
    return PUNKO_BASE_DAMAGE;
}

/**
 * @param {string} cardId
 * @param {number} level - 1-based level
 * @param {number} fallbackDamage
 * @returns {number}
 */
export function getSpellDamageByLevel(cardId, level = 1, fallbackDamage = 100) {
    const values = SPELL_DAMAGE_BY_LEVEL[cardId];
    if (!Array.isArray(values) || values.length === 0) {
        return fallbackDamage;
    }

    const safeLevel = Math.max(1, Math.floor(level || 1));
    const index = Math.max(0, Math.min(safeLevel - 1, values.length - 1));
    return values[index];
}
