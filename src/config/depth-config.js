// -------------------------------------------------
// Depth Configuration - Centralized world render order
// -------------------------------------------------

/**
 * World-space depth values.
 * Keep gameplay and world-object ordering here so tuning draw layers is easy.
 */
export const WORLD_DEPTH = Object.freeze({
    BACKGROUND: 0,
    ENEMY_LAYER: 0,
    PROJECTILE_TRAIL_SHOTGUN: 0.9,
    PROJECTILE: 1,
    DAMAGE_NUMBER: 1,
    HIT_EFFECT: 1.5,
    PROJECTILE_TRAIL_MAGIC: 1.5,
    RIPPLE_EFFECT: 2,
    FIREBALL: 11,
    SNOWBALL: 11,
    FIREBALL_DESTROY_EFFECT: 11.5,
    FIREBALL_TOP_EFFECT: 11.5,
    LIGHTNING_BOLT: 11.5,
    BASE: 11.6,
    PUNKO: 12,
    MAP_FOG: 12,
    VOLLEY_OF_ARROWS: 13,
    PUNKO_KILL_PROGRESS: 14,
});
