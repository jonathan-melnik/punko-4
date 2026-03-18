// -------------------------------------------------
// Punko Level-Up Paths - Defines deterministic Punko upgrades per level.
// -------------------------------------------------

function toBoolean(value) {
    return value === true;
}

function toFiniteNumber(value, fallback = 0) {
    return Number.isFinite(value) ? value : fallback;
}

function normalizePunkoLevelOffer(offer = {}, level = 1) {
    return {
        level: Math.max(1, Math.floor(level || 1)),
        piercing: toBoolean(offer.piercing),
        damageBonusPct: Math.max(0, toFiniteNumber(offer.damageBonusPct, 0)),
        attackSpeedBonusPct: Math.max(0, toFiniteNumber(offer.attackSpeedBonusPct, 0)),
        parallelShots: Math.max(0, Math.floor(toFiniteNumber(offer.parallelShots, 0))),
    };
}

function createPath(id, name, levels = []) {
    return {
        id,
        name,
        levels: levels.map((entry, index) => normalizePunkoLevelOffer(entry, index + 1)),
    };
}

const NO_UPGRADE_OFFER = Object.freeze(
    normalizePunkoLevelOffer({}, 1)
);

export const punkoLevelUpPaths = {
    balanced: createPath("balanced", "Balanced", [
        {},
        { damageBonusPct: 20, attackSpeedBonusPct: 35 },
        { parallelShots: 2, damageBonusPct: 15, attackSpeedBonusPct: 25 },
        { damageBonusPct: 40, attackSpeedBonusPct: 50, parallelShots: 3 },
    ]),
    autoBoosterPick: createPath("autoBoosterPick", "Auto Booster Pick", [
        {},
        { damageBonusPct: 15, attackSpeedBonusPct: 10 },
        { parallelShots: 2 },
        { damageBonusPct: 10, attackSpeedBonusPct: 20 },
        { damageBonusPct: 10, attackSpeedBonusPct: 10 },
        { parallelShots: 3 },
        { damageBonusPct: 10, attackSpeedBonusPct: 20 },
    ]),
    // damageFocus: createPath("damageFocus", "Damage Focus", [
    //     {},
    //     { damageBonusPct: 35, parallelShots: 2 },
    //     { damageBonusPct: 45, parallelShots: 3 },
    //     { damageBonusPct: 55 },
    //     { parallelShots: 3, damageBonusPct: 70, attackSpeedBonusPct: 25 },
    // ]),
    // speedFocus: createPath("speedFocus", "Speed Focus", [
    //     {},
    //     { attackSpeedBonusPct: 35 },
    //     { attackSpeedBonusPct: 45 },
    //     { attackSpeedBonusPct: 55 },
    //     { parallelShots: 3, damageBonusPct: 25, attackSpeedBonusPct: 70 },
    // ]),
};

export function getPunkoLevelUpPath(pathId) {
    if (typeof pathId !== "string" || !pathId) return null;
    return punkoLevelUpPaths[pathId] ?? null;
}

export function getPunkoLevelUpPathIds() {
    return Object.keys(punkoLevelUpPaths);
}

export function selectPunkoLevelUpPath(preferredPathId = null) {
    const preferred = getPunkoLevelUpPath(preferredPathId);
    if (preferred) return preferred;

    const pathIds = getPunkoLevelUpPathIds();
    if (pathIds.length === 0) {
        return createPath("empty", "Empty", []);
    }
    const randomIndex = Math.floor(Math.random() * pathIds.length);
    return punkoLevelUpPaths[pathIds[randomIndex]];
}

export function getPunkoLevelUpOfferForLevel(path, level) {
    const safeLevel = Math.max(1, Math.floor(level || 1));
    const raw = path?.levels?.[safeLevel - 1];
    if (!raw) {
        return { ...NO_UPGRADE_OFFER, level: safeLevel };
    }
    return normalizePunkoLevelOffer(raw, safeLevel);
}
