// -------------------------------------------------
// Game Config - Aspect ratios and map dimensions
// -------------------------------------------------

import { StartOnIds, CardId } from "./enums.js";
import { versionConfigMap, defaultConfig, debugVersion } from "./versions-config.js";

const explicitProductionFlag = typeof __IS_PRODUCTION_BUILD__ !== "undefined"
    ? (__IS_PRODUCTION_BUILD__ === true || __IS_PRODUCTION_BUILD__ === "true")
    : null;
export const isProductionBuild = explicitProductionFlag ?? (typeof import.meta !== "undefined" && import.meta.env?.PROD === true);

// Get version from Vite's define (injected at build time), default to defaultConfig
// When VERSION is not set or empty, use defaultConfig for backward compatibility
const VERSION = typeof __VERSION__ !== "undefined" ? __VERSION__ : "";
const hasConfigFor = (version) => Boolean(version && versionConfigMap[version]);
// Version selection:
// - Production: strictly use VERSION when valid, otherwise default.
// - Development: use VERSION when valid, otherwise fallback to debugVersion when valid.
const actualVersion = isProductionBuild
    ? (hasConfigFor(VERSION) ? VERSION : "")
    : (hasConfigFor(VERSION) ? VERSION : (hasConfigFor(debugVersion) ? debugVersion : ""));
export const versionsConfig = actualVersion ? versionConfigMap[actualVersion] : defaultConfig;

if (VERSION && !hasConfigFor(VERSION)) {
    console.warn(`[game-config] VERSION "${VERSION}" not found in versionConfigMap.`);
}

// Global vertical offset for the whole base area (Punko, base art, shield, enemy anchor).
const BASE_AREA_OFFSET_Y = versionsConfig.baseAreaOffsetY ?? 100;
const BASE_ENEMY_ATTACK_LINE_Y = 530;
const BASE_CENTER_Y_OFFSET = 250;

let gameConfig = {
    // Debug: Select which screen/state to start with (use StartOnIds enum values)
    // Only one can be active at a time. Use StartOnIds.default for normal game start.
    startOn: { id: StartOnIds.default, params: { cardIds: [CardId.Punko] } },
    debug: {
        // Debug flag: Show position coordinates while moving mouse (for positioning/sizing) — dev only, hidden in builds
        showPosition: false,
        // Debug flag: Show FPS meter (top-left corner)
        showFps: true,
        // Debug flag: Show performance profiler overlay (update time, render time, draw calls, etc.)
        showPerfProfiler: true,
        // Debug flag: Show gameplay timer overlay (toggle at runtime with "T")
        showTimer: false,
        // Debug flag: Draw blocker collision bodies (toggle at runtime with "P")
        showBlockerPhysics: false,
        // Debug flag: Start runs with Fireball booster effect enabled.
        defaultSelectFireballBooster: false,
        // Debug flag: Allow opening the external store URL in non-production.
        // Keep false for local dev to avoid accidental redirects.
        enableStoreLinkOpen: true,
        debugLogAllSpellLevelDescriptions: false,
        // Debug flag: Show rewards screen right after scene initialization.
        showRewardsScreenOnInitialization: false,
    },
    isSoundEnabled: true,
    // Music can be disabled independently while keeping SFX enabled.
    // If `isSoundEnabled` is false, music is always disabled regardless of this flag.
    isMusicEnabled: true,
    // Remote logging: Set to your desktop server URL to receive logs from mobile
    // Example: "http://192.168.1.100:9999/log" — set to null/empty to disable
    remoteLogUrl: "",
    // Move all base-related anchors up/down in design-space pixels.
    baseAreaOffsetY: BASE_AREA_OFFSET_Y,
    // Feature toggles for derivative game variants.
    disablePunkoMovement: true,
    // When true, Punko auto-walks to a new base X after each completed shot turn.
    // Keep false to make Punko remain in place between turns.
    movePunkoAfterTurn: false,
    disablePunkoShooting: true,
    // Aim preview settings:
    // - showBouncePath: when true, draws predicted post-bounce path while aiming
    // - bouncePathBounces: number of extra bounce segments to preview (0 = only first segment)
    aimPreview: {
        showBouncePath: true,
        bouncePathBounces: 1,
    },
    disableEnemySpawning: true,
    // Blocker movement mode:
    // - "realtime": blockers drift downward continuously
    // - "oneDown": blockers step down by one cell after each completed shot turn
    // - "levels": blockers move down by 11 rows only after current non-prize blockers are cleared
    gameMode: "levels",
    // Levels mode only: initial level-band offset into blocker map defs.
    // 0 = start at beginning, 1 = skip first 11 rows, 2 = skip first 22 rows, etc.
    levelsStartLevel: 0,
    // Speed tuning for realtime mode only.
    blockersMoveDown: {
        speedPxPerSec: 10,
    },
    // Total number of shot turns Punko can fire in a run.
    // Multi-ball effects consume only 1 turn per trigger pull.
    punkoShotBallLimit: 6,
    // Open store on the next shot tap after every X completed shot turns.
    // Example: 4 means "shoot 4 times, next shoot tap opens store, then repeats".
    // Set to Infinity, null, undefined, or <= 0 to disable this auto-store behavior.
    storeOpenOnShotAttemptCount: versionsConfig.storeOpenOnShotAttemptCount ?? null,
    // Zombie death behavior for blocker damage:
    // - true: zombies die progressively as blocker health drops
    // - false: zombies stay alive until blocker health reaches 0
    blockerZombieDeaths: {
        killOnAnyBlockerHealthLoss: false,
    },
    // Mana cost for using cards
    cardManaCost: 2,
    // Optional fixed card IDs for the very first boosters menu shown in a run.
    // Set to null to keep fully random behavior.
    // Example: [CardId.Punko, CardId.Fireball, CardId.LightningBolt]
    boostersMenuFirstCardIds: [CardId.DoubleBalls, CardId.Fireball],
    // Optional card IDs that should appear in every boosters menu (dev/testing helper).
    // Keep this empty in production-oriented configs.
    boostersMenuAlwaysCardIds: [],
    // Optional fixed card IDs for lootbox/treasure boosters menu picks only.
    // When set, treasure picks use only these cards (no random fill).
    boostersMenuTreasureCardIds: [CardId.Fireball, CardId.DoubleBalls],
    // Optional fixed Punko level-up path ID.
    // When null/empty, one path is selected randomly on game initialization.
    // See src/config/punko-level-up-paths.js for available IDs.
    punkoLevelUpPathId: null,
    // Enemy spawn initial config is loaded from embedded assets (common/data/enemy-spawn-config.json) for single-HTML playable.
    // Store URL for the game (single-link mode and fallback)
    storeUrl: "https://punko-io.onelink.me/Ak2p/punko",
    // When true, always use storeUrl and skip platform-specific store links.
    preferSingleStoreLink: false,
    // Sound settings - always on in production builds (npm run build / build:all / build:all-versions)
    androidStoreUrl: "https://play.google.com/store/apps/details?id=com.Agonalea.Punko.io",
    iosStoreUrl: "https://apps.apple.com/us/app/punko-tower-defense/id6463813666",
};

if (isProductionBuild) {
    gameConfig = {
        ...gameConfig,
        isSoundEnabled: true,
        isMusicEnabled: true,
        debug: {
            showPosition: false,
            showFps: false,
            showPerfProfiler: false,
            showTimer: false,
            showBlockerPhysics: false,
            defaultSelectFireballBooster: false,
        },
        levelsStartLevel: 0,
        boostersMenuAlwaysCardIds: [],
    };
}

export { gameConfig };
