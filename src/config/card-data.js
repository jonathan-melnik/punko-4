// -------------------------------------------------
// Card Data - Centralized card information
// -------------------------------------------------

import { CardId } from "./enums.js";
import { getSpellDamageByLevel } from "./damage-config.js";

export { CardId };

/** Card IDs that use placement/drag mode (ability cards) */
export const SpellCardIds = [
    CardId.Fireball,
    CardId.LightningBolt,
    CardId.VolleyOfArrows,
    CardId.Snowball,
];

const SPELL_DESCRIPTION_EXCLUDED_KEYS = new Set(["skinName", "forcedHitSequence"]);

const SPELL_STAT_LABELS = {
    damage: "DAMAGE",
    cooldownMs: "COOLDOWN",
    fireballs: "FIREBALL COUNT",
    arrows: "ARROW COUNT",
    fireIntervalMs: "STRIKE INTERVAL",
    strikeRadius: "STRIKE RADIUS",
    radius: "RADIUS",
    slowDurationMs: "SLOW DURATION",
    slowStrength: "SLOW STRENGTH",
};

const SPELL_STAT_ABSOLUTE_DIFF_KEYS = new Set(["fireballs"]);
/** Card IDs that use placement mode (tower cards) */
export const TowerCardIds = [CardId.Punko];
/** Default card cooldown: 2 minutes (ms) */
const CARD_COOLDOWN_DEFAULT_MS = 2 * 60 * 1000;

function createEmptyPunkoLevels(levelCount = 1) {
    const safeLevelCount = Math.max(1, Math.floor(levelCount || 1));
    return Array.from({ length: safeLevelCount }, () => ({}));
}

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
    description: "".toUpperCase(),
    assetKey: "punko-card",
    // Runtime level count is synchronized with selected Punko level-up path.
    levels: createEmptyPunkoLevels(1),
};
cardData[CardId.Fireball] = {
    id: CardId.Fireball,
    name: "Fireball".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Explodes on impact".toUpperCase(),
    assetKey: "fireball-card",
    levels: [
        { fireballs: 1, damage: getSpellDamageByLevel(CardId.Fireball, 1) },
        { fireballs: 2, damage: getSpellDamageByLevel(CardId.Fireball, 2) },
        { fireballs: 3, damage: getSpellDamageByLevel(CardId.Fireball, 3) },
    ],
};
cardData[CardId.LightningBolt] = {
    id: CardId.LightningBolt,
    name: "Lightning Bolt".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Precise thunder blast".toUpperCase(),
    assetKey: "lightning-bolt-card",
    levels: [
        { damage: getSpellDamageByLevel(CardId.LightningBolt, 1), radius: 35 },
        { damage: getSpellDamageByLevel(CardId.LightningBolt, 2), radius: 45 },
        { damage: getSpellDamageByLevel(CardId.LightningBolt, 3), radius: 55 },
    ],
};
cardData[CardId.VolleyOfArrows] = {
    id: CardId.VolleyOfArrows,
    name: "Volley Of Arrows".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Repeated arrow strikes".toUpperCase(),
    assetKey: "volley-of-arrows-card",
    levels: [
        { arrows: 1, fireIntervalMs: 2000, strikeRadius: 30, damage: getSpellDamageByLevel(CardId.VolleyOfArrows, 1), skinName: "mini", forcedHitSequence: [true, true, false] },
        { arrows: 1, fireIntervalMs: 1500, strikeRadius: 55, damage: getSpellDamageByLevel(CardId.VolleyOfArrows, 3), skinName: "normal", forcedHitSequence: [] },
        { arrows: 1, fireIntervalMs: 1500, strikeRadius: 80, damage: getSpellDamageByLevel(CardId.VolleyOfArrows, 4), skinName: "mega", forcedHitSequence: [] },
    ],
};
cardData[CardId.Snowball] = {
    id: CardId.Snowball,
    name: "Snowball".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Slows enemies\ndeals light damage".toUpperCase(),
    assetKey: "snowball-card",
    levels: [
        { damage: getSpellDamageByLevel(CardId.Snowball, 1), slowStrength: 1, slowDurationMs: 10000 },
        { damage: getSpellDamageByLevel(CardId.Snowball, 2), slowStrength: 1, slowDurationMs: 12000 },
        { damage: getSpellDamageByLevel(CardId.Snowball, 3), slowStrength: 1, slowDurationMs: 14000 },
    ],
};
cardData[CardId.Razor] = {
    id: CardId.Razor,
    name: "Razor".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Cuts enemies in half".toUpperCase(),
    assetKey: "razor-card",
    levels: [
        { damage: getSpellDamageByLevel(CardId.Razor, 1), radius: 35 },
        { damage: getSpellDamageByLevel(CardId.Razor, 2), radius: 45 },
        { damage: getSpellDamageByLevel(CardId.Razor, 3), radius: 55 },
    ],
};
cardData[CardId.Jack] = {
    id: CardId.Jack,
    name: "Jack".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Punches enemies".toUpperCase(),
    assetKey: "jack-card",
    levels: [
        { damage: getSpellDamageByLevel(CardId.Jack, 1), radius: 35 },
        { damage: getSpellDamageByLevel(CardId.Jack, 2), radius: 45 },
        { damage: getSpellDamageByLevel(CardId.Jack, 3), radius: 55 },
    ],
};
cardData[CardId.DoubleBalls] = {
    id: CardId.DoubleBalls,
    name: "Double Balls".toUpperCase(),
    manaCost: 4,
    cooldownMs: 5000,
    description: "Shoots two balls".toUpperCase(),
    assetKey: "double-ball-card",
    levels: [
        { balls: 2 },
        { balls: 3 },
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

export function setPunkoLevelCount(levelCount) {
    const punkoData = cardData[CardId.Punko];
    if (!punkoData) return;
    punkoData.levels = createEmptyPunkoLevels(levelCount);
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

function isNumeric(value) {
    return typeof value === "number" && Number.isFinite(value);
}

function getSpellStatLabel(statKey) {
    return SPELL_STAT_LABELS[statKey] || statKey.replace(/([A-Z])/g, " $1").toUpperCase();
}

function formatPercentChange(changeRatio) {
    const absPct = Math.abs(changeRatio * 100);
    if (absPct >= 10) {
        return `${Math.round(absPct)}%`;
    }
    return `${absPct.toFixed(1).replace(/\.0$/, "")}%`;
}

function formatSpellStatDiffLine(statKey, previousValue, nextValue) {
    const label = getSpellStatLabel(statKey);
    if (!isNumeric(previousValue) || !isNumeric(nextValue) || previousValue === nextValue) {
        return null;
    }

    if (SPELL_STAT_ABSOLUTE_DIFF_KEYS.has(statKey)) {
        const delta = nextValue - previousValue;
        const sign = delta > 0 ? "+" : "";
        return `${label} ${sign}${delta}`;
    }

    if (previousValue === 0) {
        const signedDelta = nextValue - previousValue;
        const prefix = signedDelta > 0 ? "+" : "";
        return `${label} ${prefix}${signedDelta}`;
    }

    const ratio = (nextValue - previousValue) / previousValue;
    if (ratio === 0) {
        return null;
    }
    const sign = ratio > 0 ? "+" : "-";
    return `${label} ${sign}${formatPercentChange(ratio)}`;
}

function getComparableSpellStatKeys(cardId, previousLevelConfig, nextLevelConfig) {
    const keys = new Set([
        ...Object.keys(previousLevelConfig || {}),
        ...Object.keys(nextLevelConfig || {}),
    ]);

    // Include base card cooldown if levels do not override it.
    keys.add("cooldownMs");

    return [...keys].filter(key => !SPELL_DESCRIPTION_EXCLUDED_KEYS.has(key));
}

/**
 * Get dynamic spell level-up description based on changes from previous level.
 * For level 1, this returns fallbackDescription unchanged.
 *
 * @param {string} cardId
 * @param {number} nextLevel - 1-based level to show in menu
 * @param {string} fallbackDescription
 * @returns {string}
 */
export function getSpellLevelUpDescription(cardId, nextLevel, fallbackDescription = "") {
    if (!SpellCardIds.includes(cardId)) {
        return fallbackDescription;
    }

    const safeLevel = Math.max(1, Math.floor(nextLevel || 1));
    if (safeLevel <= 1) {
        return fallbackDescription;
    }

    const card = getCardData(cardId);
    const levels = card?.levels;
    if (!Array.isArray(levels) || levels.length === 0) {
        return fallbackDescription;
    }

    const previousLevelIndex = Math.max(0, Math.min(safeLevel - 2, levels.length - 1));
    const nextLevelIndex = Math.max(0, Math.min(safeLevel - 1, levels.length - 1));
    const previousLevelConfig = levels[previousLevelIndex] || {};
    const nextLevelConfig = levels[nextLevelIndex] || {};

    const lines = [];
    const keys = getComparableSpellStatKeys(cardId, previousLevelConfig, nextLevelConfig);
    keys.forEach(key => {
        const previousValue = previousLevelConfig[key] ?? (key === "cooldownMs" ? card?.cooldownMs : undefined);
        const nextValue = nextLevelConfig[key] ?? (key === "cooldownMs" ? card?.cooldownMs : undefined);
        const line = formatSpellStatDiffLine(key, previousValue, nextValue);
        if (line) {
            lines.push(line);
        }
    });

    return lines.length > 0 ? lines.join("\n") : fallbackDescription;
}

/**
 * Returns all menu description texts for each level of a spell.
 * @param {string} cardId
 * @returns {{level:number, description:string}[]}
 */
export function getAllSpellLevelDescriptions(cardId) {
    const card = getCardData(cardId);
    const levels = card?.levels ?? [];
    return levels.map((_, index) => {
        const level = index + 1;
        return {
            level,
            description: getSpellLevelUpDescription(cardId, level, card?.description || ""),
        };
    });
}
