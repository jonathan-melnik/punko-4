// -------------------------------------------------
// Sound Manager - Handles audio playback
// -------------------------------------------------

import { getCommonAssetPath } from "../config/skin-config.js";
import { gameConfig } from "../config/game-config.js";

const MUSIC_KEY = "music/Punkoio_Nivel1_Waves";
const BALL_BOUNCE_SFX_ASSETS = [
    { key: "sfx/ball-bounce-1", path: "sfx/ball-bounce/075_ball_bounce_1.wav" },
    { key: "sfx/ball-bounce-2", path: "sfx/ball-bounce/076_ball_bounce_2.wav" },
    { key: "sfx/ball-bounce-3", path: "sfx/ball-bounce/077_ball_bounce_3.wav" },
    { key: "sfx/ball-bounce-4", path: "sfx/ball-bounce/078_ball_bounce_4.wav" },
];
const DESTROYED_BLOCK_SFX_ASSETS = [
    { key: "sfx/destroyed-block-1", path: "sfx/destroyed-block/079__destroyed_block1.wav" },
    { key: "sfx/destroyed-block-2", path: "sfx/destroyed-block/080__destroyed_block2.wav" },
    { key: "sfx/destroyed-block-3", path: "sfx/destroyed-block/081__destroyed_block3.wav" },
    { key: "sfx/destroyed-block-4", path: "sfx/destroyed-block/082__destroyed_block4.wav" },
];
const AIM_BALL_BOUNCE_SFX_BASE_RATE = 1;
const AIM_BALL_BOUNCE_SFX_RATE_GAIN_PER_BOUNCE = 0.05;
const AIM_BALL_BOUNCE_SFX_MAX_RATE = 2;
const TEST_SFX_ASSETS = [
    // click-boosters-menu
    { key: "sfx/click-boosters-menu-1", path: "sfx/click-boosters-menu/Cardboard Box Pickup 3.ogg" },
    // evolve
    { key: "sfx/prize-1", path: "sfx/evolve/Builder_Game_Magic_Buff_Fire_1.ogg" },
    // fireball/explosion
    { key: "sfx/fireball/explosion-6", path: "sfx/fireball/explosion/fireball_explosion,__#3-1773618841258.ogg" },
    // fireball/launch
    { key: "sfx/fireball/launch-1", path: "sfx/fireball/launch/Fantasy_Game_Magic_Fire_Instant_Cast_Spell_B.ogg" },
    // lightning-bolt/electrified
    { key: "sfx/lightning-bolt/electrified-3", path: "sfx/lightning-bolt/electrified/electricity_#4-1773616651988.ogg" },
    // lightning-bolt/strike
    { key: "sfx/lightning-bolt/strike-3", path: "sfx/lightning-bolt/strike/videogame,_zombie_en_#3-1773616367298.ogg" },
    // music
    { key: "sfx/music-1", path: "sfx/music/Siege_Protocol.ogg" },
    // punko/shoot
    { key: "sfx/punko/shoot-8", path: "sfx/punko/shoot/tiny_explosion_#3-1773621490380.ogg" },
    // snowball
    { key: "sfx/snowball-3", path: "sfx/snowball/constant_f_sound_mad_#2-1773615285283.ogg" },
    // zombie-boss
    { key: "sfx/zombie-boss-1", path: "sfx/zombie-boss/Fantasy_Game_Attack_Creature_Growl_2.ogg" },
    { key: "sfx/zombie-boss-2", path: "sfx/zombie-boss/zombie_boss_growl,_d_#1-1773617588396.ogg" },
    { key: "sfx/zombie-boss-3", path: "sfx/zombie-boss/zombie_boss_growl,_d_#4-1773617582530.ogg" },
    { key: "sfx/zombie-boss-4", path: "sfx/zombie-boss/zombie_boss_growl_#2-1773617491913.ogg" },
    // ball puff
    { key: "sfx/ball-puff/magic-poof-1", path: "sfx/ball puff/Builder_Game_Magic_Poof_1.wav" },
    { key: "sfx/ball-puff/fuzzy-poof-button-1", path: "sfx/ball puff/Puzzle_Game_Organic_Fuzzy_Poof_Perc_UI_Button_1.mp3" },
    // balls-bomb
    { key: "sfx/balls-bomb/rush", path: "sfx/balls-bomb/056_punko_rush.mp3" },
    { key: "sfx/balls-bomb/gathering-end-sudden", path: "sfx/balls-bomb/063_mg_gathering_end_sudden.wav" },
    // fail
    { key: "sfx/fail/game-over-cue-1", path: "sfx/fail/Sea Shell Game Over or Negative Cue 1.wav" },
    { key: "sfx/fail/poof-vanish-1", path: "sfx/fail/Vibrant Game Poof Vanish In 1.wav" },
    // lootbox puff
    { key: "sfx/lootbox-puff/crystal-collect-swoosh", path: "sfx/lootbox puff/Quest_Game_Magic_Poof_Crystal_Collect_1_Swoosh.mp3" },
    { key: "sfx/lootbox-puff/stock-hit-poof", path: "sfx/lootbox puff/Quest_Game_Magic_Stock_Hit_1_Poof.mp3" },
    { key: "sfx/lootbox-puff/hit-poof-dissolve", path: "sfx/lootbox puff/Vibrant Game Hit Poof Dissolve 1.wav" },
    { key: "sfx/lootbox-puff/wet-bong-dissolve", path: "sfx/lootbox puff/Vibrant Game Wet Bong Alert 2 Dissolve.wav" },
    // next-level
    { key: "sfx/next-level/feature-good-job", path: "sfx/next-level/065_feature_good_job.wav" },
    { key: "sfx/next-level/character-level-up", path: "sfx/next-level/070_character_level_up.wav" },
    // rewards
    { key: "sfx/rewards/better-reward", path: "sfx/rewards/026_better_reward.wav" },
];

class SoundManager {
    constructor() {
        this.scene = null;
        this.musicSound = null;
        this.jinglePlayed = false;
        this.musicStarted = false;
        this.volumeUnlocked = false;
        this.lastPlayTimes = {}; // Track last play times for throttled sounds
        /** @type {Array<{ key: string, config: Object, startTime: number }>} */
        this.pendingSounds = [];
        /** @type {Array<{ key: string, config: Object }>} */
        this.pendingLoopSounds = [];
        /** @type {{ startTime: number } | null} */
        this.pendingMusic = null;
        /** @type {Map<string, Phaser.Sound.BaseSound>} */
        this.activeLoopSounds = new Map();
        /** @type {null | {
         *   key: string,
         *   trackA: Phaser.Sound.BaseSound,
         *   trackB: Phaser.Sound.BaseSound,
         *   activeTrack: Phaser.Sound.BaseSound | null,
         *   inactiveTrack: Phaser.Sound.BaseSound | null,
         *   volume: number,
         *   fadeMs: number,
         *   offsetMs: number,
         *   transitionEveryMs: number | null,
         *   nextTransitionTimer: Phaser.Time.TimerEvent | null,
         * }} */
        this.crossfadeMusicState = null;
    }

    initialize(scene) {
        this.scene = scene;
        // this.scene.sound.volume = 0;
    }

    isMusicEnabled() {
        return gameConfig.isSoundEnabled && gameConfig.isMusicEnabled !== false;
    }

    getMusicPlaybackRate(overrideRate) {
        const rate = typeof overrideRate === "number" ? overrideRate : 1;
        // Keep rate in a safe positive range for Phaser/WebAudio playback.
        return Math.min(4, Math.max(0.1, typeof rate === "number" ? rate : 1));
    }

    /**
     * Set global volume to 1 on first user gesture and flush pending sounds:
     * play each from the correct position (or skip if it would have already finished).
     */
    unlockVolume() {
        if (this.volumeUnlocked || !this.scene) {
            return;
        }
        this.volumeUnlocked = true;

        const now = Date.now();

        // Flush pending one-shot sounds: play with seek or skip if past duration
        for (const { key, config, startTime } of this.pendingSounds) {
            const elapsedSec = (now - startTime) / 1000;
            const soundDef = this.scene.sound.get(key);
            const duration = soundDef?.duration ?? 0;
            if (duration > 0 && elapsedSec >= duration) {
                continue; // Would have already finished
            }
            const seek = Math.min(Math.max(0, elapsedSec), duration || elapsedSec);
            this.scene.sound.play(key, { ...config, seek });
        }
        this.pendingSounds = [];

        // Flush pending loop sounds
        for (const { key, config } of this.pendingLoopSounds) {
            this.playLoopSound(key, config);
        }
        this.pendingLoopSounds = [];

        // Flush pending music: start from correct position in loop
        if (this.pendingMusic && !this.musicStarted && this.isMusicEnabled()) {
            const elapsedSec = (now - this.pendingMusic.startTime) / 1000;
            const musicDef = this.scene.sound.get(MUSIC_KEY);
            const duration = musicDef?.duration ?? 0;
            const seekTo = duration > 0 ? elapsedSec % duration : 0;
            try {
                this.musicSound = this.scene.sound.play(MUSIC_KEY, {
                    loop: true,
                    volume: 1.0,
                    seek: seekTo,
                    rate: this.getMusicPlaybackRate(),
                });
                this.musicStarted = true;
            } catch (e) {
                console.warn("SoundManager: Failed to play music:", e);
            }
            this.pendingMusic = null;
        }
    }

    /**
     * Load all audio assets
     * Should be called from assets.js preload() method
     */
    preload() {
        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized. Call initialize() first.");
            return;
        }

        // Use global asset function (defined in main.js as window.asset)
        // It's also available as a global 'asset' function, but we use window.asset for clarity
        const asset = window.asset;

        // Load sound effects
        this.scene.load.audio("sfx/013_tap", asset(getCommonAssetPath("sfx/013_tap.ogg")));
        for (const { key, path } of BALL_BOUNCE_SFX_ASSETS) {
            this.scene.load.audio(key, asset(getCommonAssetPath(path)));
        }
        for (const { key, path } of DESTROYED_BLOCK_SFX_ASSETS) {
            this.scene.load.audio(key, asset(getCommonAssetPath(path)));
        }

        // Test SFX aliases for quick manual auditioning
        for (const { key, path } of TEST_SFX_ASSETS) {
            this.scene.load.audio(key, asset(getCommonAssetPath(path)));
        }

    }

    /**
     * Start playing background music in a loop
     * Should be called after a user gesture to comply with browser autoplay policies
     */
    playMusic() {
        if (!this.isMusicEnabled()) {
            return;
        }

        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized.");
            return;
        }

        if (this.musicStarted) {
            return; // Already started (may not be playing if paused, but we don't want to restart)
        }

        if (!this.volumeUnlocked) {
            this.pendingMusic = { startTime: Date.now() };
            return;
        }

        try {
            this.musicSound = this.scene.sound.play(MUSIC_KEY, {
                loop: true,
                volume: 1.0,
                rate: this.getMusicPlaybackRate(),
            });
            this.musicStarted = true;
        } catch (error) {
            console.warn("SoundManager: Failed to play music:", error);
        }
    }

    /**
     * Play a music file with two persistent looping tracks and crossfade by volume only.
     * This avoids play/start timing spikes during transitions.
     * @param {string} key - Audio key to play (e.g. "sfx/music-1")
     * @param {{ volume?: number, fadeMs?: number, offsetMs?: number, rate?: number, transitionEveryMs?: number }} config
     */
    playCrossfadeMusic(key, config = {}) {
        if (!this.isMusicEnabled()) {
            return;
        }

        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized.");
            return;
        }

        if (!this.volumeUnlocked) {
            console.warn("SoundManager: Volume is locked. Trigger a user gesture first.");
            return;
        }

        const volume = typeof config.volume === "number" ? config.volume : 1.0;
        const fadeMs = Math.max(0, typeof config.fadeMs === "number" ? config.fadeMs : 2000);
        const offsetMs = typeof config.offsetMs === "number"
            ? Math.max(0, config.offsetMs)
            : fadeMs;
        const rate = this.getMusicPlaybackRate(config.rate);
        const transitionEveryMs = typeof config.transitionEveryMs === "number"
            ? Math.max(0, config.transitionEveryMs)
            : null;

        // Only one crossfade-music test session at a time.
        this.stopCrossfadeMusic();

        const trackA = this.scene.sound.add(key, { loop: true, volume: 0, rate });
        const trackB = this.scene.sound.add(key, { loop: true, volume: 0, rate });

        this.crossfadeMusicState = {
            key,
            trackA,
            trackB,
            activeTrack: trackA,
            inactiveTrack: trackB,
            volume,
            fadeMs,
            offsetMs,
            rate,
            transitionEveryMs,
            nextTransitionTimer: null,
        };

        // Start both tracks immediately; only volumes are crossfaded afterwards.
        trackA.play({ volume, rate });
        trackA.setVolume(volume);
        const durationSec = this.scene.sound.get(key)?.duration ?? 0;
        const offsetSec = durationSec > 0
            ? ((offsetMs / 1000) % durationSec)
            : (offsetMs / 1000);
        trackB.play({ volume: 0, rate, seek: offsetSec });
        trackB.setVolume(0);
        // Keep a single source of truth for "background music has started"
        // so callers can gate first-start logic regardless of music mode.
        this.musicStarted = true;
        this.scheduleNextCrossfadeTransition();
    }

    stopCrossfadeMusic() {
        const state = this.crossfadeMusicState;
        if (!state) {
            return;
        }

        if (state.nextTransitionTimer) {
            state.nextTransitionTimer.remove(false);
        }

        for (const track of [state.trackA, state.trackB]) {
            if (track && track.isPlaying) {
                track.stop();
            }
            track.destroy();
        }

        this.crossfadeMusicState = null;
        if (!this.musicSound?.isPlaying) {
            this.musicStarted = false;
        }
    }

    scheduleNextCrossfadeTransition() {
        const state = this.crossfadeMusicState;
        if (!state || !state.activeTrack) {
            return;
        }

        if (typeof state.transitionEveryMs === "number") {
            state.nextTransitionTimer = this.scene.time.delayedCall(state.transitionEveryMs, () => {
                this.crossfadeTransition();
            });
            return;
        }

        const durationMs = (state.activeTrack.duration || 0) * 1000;
        if (durationMs <= 0) {
            console.warn(`SoundManager: Could not determine duration for crossfade music key "${state.key}".`);
            return;
        }

        // Phaser reports asset duration at normal speed; adjust by playback rate
        // so transition starts `fadeMs` before the *actual* end.
        const effectiveDurationMs = durationMs / Math.max(0.1, state.rate || 1);
        const currentSeekMs = ((state.activeTrack.seek || 0) * 1000) / Math.max(0.1, state.rate || 1);
        const remainingMs = Math.max(0, effectiveDurationMs - currentSeekMs);
        const delayMs = Math.max(0, remainingMs - state.fadeMs);
        state.nextTransitionTimer = this.scene.time.delayedCall(delayMs, () => {
            this.crossfadeTransition();
        });
    }

    crossfadeTransition() {
        const state = this.crossfadeMusicState;
        if (!state || !state.activeTrack || !state.inactiveTrack) {
            return;
        }

        const outgoingTrack = state.activeTrack;
        const incomingTrack = state.inactiveTrack;

        // Clear stale tweens so old fades cannot override current transition volumes.
        this.scene.tweens.killTweensOf(outgoingTrack);
        this.scene.tweens.killTweensOf(incomingTrack);

        outgoingTrack.setRate(state.rate);
        incomingTrack.setRate(state.rate);
        outgoingTrack.setVolume(Math.min(state.volume, outgoingTrack.volume ?? state.volume));
        incomingTrack.setVolume(Math.max(0, Math.min(state.volume, incomingTrack.volume ?? 0)));

        if (state.fadeMs > 0) {
            this.scene.tweens.add({
                targets: outgoingTrack,
                volume: 0,
                duration: state.fadeMs,
                ease: "Linear",
            });

            this.scene.tweens.add({
                targets: incomingTrack,
                volume: state.volume,
                duration: state.fadeMs,
                ease: "Linear",
            });
        } else {
            outgoingTrack.setVolume(0);
            incomingTrack.setVolume(state.volume);
        }

        state.activeTrack = incomingTrack;
        state.inactiveTrack = outgoingTrack;
        this.scheduleNextCrossfadeTransition();
    }

    /**
     * Play a sound effect
     * @param {string} key - The audio key to play
     * @param {Object} config - Optional config object (volume, etc.)
     */
    playSound(key, config = {}) {
        if (!gameConfig.isSoundEnabled) {
            return;
        }

        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized.");
            return;
        }

        const defaultConfig = {
            volume: 1.0,
            ...config,
        };

        if (!this.volumeUnlocked) {
            this.pendingSounds.push({ key, config: defaultConfig, startTime: Date.now() });
            return;
        }

        this.scene.sound.play(key, defaultConfig);
    }

    /**
     * Play a sequence of sounds in order. Each sound starts when the previous one completes.
     * @param {string[]} keys - Array of audio keys to play in order
     * @param {Object} config - Optional config object (volume, etc.)
     */
    playSoundSequence(keys, config = {}) {
        if (!keys || keys.length === 0) {
            return;
        }
        if (!gameConfig.isSoundEnabled || !this.scene) {
            return;
        }
        const defaultConfig = { volume: 1.0, ...config };
        if (!this.volumeUnlocked) {
            return;
        }
        const playNext = (index) => {
            if (index >= keys.length) {
                return;
            }
            const sound = this.scene.sound.play(keys[index], defaultConfig);
            if (sound && index + 1 < keys.length) {
                sound.once("complete", () => playNext(index + 1));
            }
        };
        playNext(0);
    }

    /**
     * Play a sound effect after a delay, using the scene's game time (delay does not advance when game is paused).
     * @param {string} key - The audio key to play
     * @param {number} delayMs - Delay in milliseconds (game time)
     * @param {Object} config - Optional config object (volume, etc.)
     * @returns {Phaser.Time.TimerEvent | null} The timer event, or null. Use scene.time.removeEvent() to cancel before it fires.
     */
    playSoundDelayed(key, delayMs, config = {}) {
        if (!gameConfig.isSoundEnabled) {
            return null;
        }

        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized.");
            return null;
        }

        const delay = Math.max(0, Number(delayMs) || 0);
        return this.scene.time.delayedCall(delay, () => {
            this.playSound(key, config);
        });
    }

    /**
     * Play a looping sound effect. Replaces any currently active loop with the same key.
     * @param {string} key - The audio key to play
     * @param {Object} config - Optional config object (volume, etc.)
     */
    playLoopSound(key, config = {}) {
        if (!gameConfig.isSoundEnabled) {
            return;
        }

        if (!this.scene) {
            console.warn("SoundManager: Scene not initialized.");
            return;
        }

        const defaultConfig = {
            volume: 1.0,
            loop: true,
            ...config,
            loop: true,
        };

        if (!this.volumeUnlocked) {
            this.pendingLoopSounds = this.pendingLoopSounds.filter((pending) => pending.key !== key);
            this.pendingLoopSounds.push({ key, config: defaultConfig });
            return;
        }

        this.stopLoopSound(key);

        const sound = this.scene.sound.add(key, defaultConfig);
        sound.play();
        this.activeLoopSounds.set(key, sound);
    }

    /**
     * Stop a looping sound effect by key.
     * @param {string} key - The audio key to stop
     */
    stopLoopSound(key) {
        this.pendingLoopSounds = this.pendingLoopSounds.filter((pending) => pending.key !== key);
        const activeSound = this.activeLoopSounds.get(key);
        if (!activeSound) {
            return;
        }
        activeSound.stop();
        activeSound.destroy();
        this.activeLoopSounds.delete(key);
    }

    /**
     * Play a random sound from an array of keys
     * @param {string[]} keys - Array of audio keys to choose from
     * @param {Object} config - Optional config object (volume, etc.)
     * @param {number} throttleMs - Optional throttle time in milliseconds. If provided, the sound will only play if it hasn't been played in the last throttleMs milliseconds.
     */
    playRandomSound(keys, config = {}, throttleMs = null) {
        if (!keys || keys.length === 0) {
            return;
        }

        // Create a unique key for this sound group for throttling
        const throttleKey = throttleMs !== null ? keys.sort().join(",") : null;

        // Check throttle if applicable
        if (throttleKey && throttleMs !== null) {
            const now = this.scene ? this.scene.time.now : Date.now();
            const lastPlayTime = this.lastPlayTimes[throttleKey] || 0;

            if (now - lastPlayTime < throttleMs) {
                return; // Too soon, skip playing
            }

            // Update last play time
            this.lastPlayTimes[throttleKey] = now;
        }

        const randomKey = keys[Math.floor(Math.random() * keys.length)];
        this.playSound(randomKey, config);
    }

    /**
     * Play random aim-ball bounce SFX with rising pitch as bounce count increases.
     * @param {number} bounceCount
     */
    playAimBallBounceSound(bounceCount = 1) {
        const bounceNumber = Math.max(1, Math.floor(Number(bounceCount) || 1));
        const rate = Math.min(
            AIM_BALL_BOUNCE_SFX_MAX_RATE,
            AIM_BALL_BOUNCE_SFX_BASE_RATE + (bounceNumber - 1) * AIM_BALL_BOUNCE_SFX_RATE_GAIN_PER_BOUNCE,
        );
        this.playRandomSound(BALL_BOUNCE_SFX_ASSETS.map(({ key }) => key), {
            volume: 0.9,
            rate,
        });
    }

    playDestroyedBlockSound() {
        this.playRandomSound(
            DESTROYED_BLOCK_SFX_ASSETS.map(({ key }) => key),
            { volume: 0.9 },
        );
    }

    /**
     * Play the jingle sound (with protection against multiple plays)
     */
    playJingle() {
        if (this.jinglePlayed) {
            return; // Already played
        }

        this.jinglePlayed = true;
        this.playSound("sfx/012_jingle");

        // Reset flag after a delay to allow it to play again in future scenarios
        if (this.scene) {
            this.scene.time.delayedCall(2000, () => {
                this.jinglePlayed = false;
            });
        }
    }
}

// Export singleton instance
export const soundManager = new SoundManager();
