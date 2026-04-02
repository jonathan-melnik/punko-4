// -------------------------------------------------
// Depth Configuration - Centralized world render order
// -------------------------------------------------

/**
 * World-space depth values.
 * Keep gameplay and world-object ordering here so tuning draw layers is easy.
 */
export const WORLD_DEPTH = Object.freeze({
    BACKGROUND: 0,
    SHAPES: 0,
    ENEMY_LAYER: 1,
    PROJECTILE: 1,
    DAMAGE_NUMBER: 1,
    HIT_EFFECT: 1.5,
    PROJECTILE_TRAIL_MAGIC: 1.5,
    RIPPLE_EFFECT: 2,
    BASE: 11.6,
    PUNKO: 12,
    MAP_FOG: 12,
    PUNKO_KILL_PROGRESS: 14,
});

/** Letterbox side-frame tree sprites (`SideFrameContainer`). */
export const TREES_DEPTH = 11;
