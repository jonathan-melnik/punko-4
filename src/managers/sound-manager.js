// -------------------------------------------------
// Sound Manager - Handles audio playback
// -------------------------------------------------

import { getCommonAssetPath } from "../config/skin-config.js";
import { gameConfig } from "../config/game-config.js";

const MUSIC_KEY = "music/Punkoio_Nivel1_Waves";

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
        /** @type {{ startTime: number } | null} */
        this.pendingMusic = null;
    }

    initialize(scene) {
        this.scene = scene;
        // this.scene.sound.volume = 0;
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

        // Flush pending music: start from correct position in loop
        if (this.pendingMusic && !this.musicStarted) {
            const elapsedSec = (now - this.pendingMusic.startTime) / 1000;
            const musicDef = this.scene.sound.get(MUSIC_KEY);
            const duration = musicDef?.duration ?? 0;
            const seekTo = duration > 0 ? elapsedSec % duration : 0;
            try {
                this.musicSound = this.scene.sound.play(MUSIC_KEY, {
                    loop: true,
                    volume: 1.0,
                    seek: seekTo,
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

        // Load background music
        this.scene.load.audio(MUSIC_KEY, asset(getCommonAssetPath("music/Punkoio_Nivel1_Waves.ogg")));

        // Load sound effects
        this.scene.load.audio("sfx/012_jingle", asset(getCommonAssetPath("sfx/012_jingle.ogg")));
        this.scene.load.audio("sfx/013_tap", asset(getCommonAssetPath("sfx/013_tap.ogg")));
        this.scene.load.audio("sfx/033_base_dmg_fx-001", asset(getCommonAssetPath("sfx/033_base_dmg_fx-001.ogg")));
        this.scene.load.audio("sfx/034_base_dmg_fx-002", asset(getCommonAssetPath("sfx/034_base_dmg_fx-002.ogg")));
        this.scene.load.audio("sfx/035_base_dmg_fx-003", asset(getCommonAssetPath("sfx/035_base_dmg_fx-003.ogg")));
        this.scene.load.audio("sfx/036_base_dmg_fx-004", asset(getCommonAssetPath("sfx/036_base_dmg_fx-004.ogg")));
        this.scene.load.audio("sfx/048_creep_dies1", asset(getCommonAssetPath("sfx/048_creep_dies1.ogg")));
        this.scene.load.audio("sfx/049_creep_dies2", asset(getCommonAssetPath("sfx/049_creep_dies2.ogg")));
        this.scene.load.audio("sfx/071_ability_active", asset(getCommonAssetPath("sfx/071_ability_active.ogg")));
        this.scene.load.audio("sfx/sfxGP_alarm", asset(getCommonAssetPath("sfx/sfxGP_alarm.ogg")));
    }

    /**
     * Start playing background music in a loop
     * Should be called after a user gesture to comply with browser autoplay policies
     */
    playMusic() {
        if (!gameConfig.isSoundEnabled) {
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
            });
            this.musicStarted = true;
        } catch (error) {
            console.warn("SoundManager: Failed to play music:", error);
        }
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
