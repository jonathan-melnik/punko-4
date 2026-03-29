import { soundManager } from "./managers/sound-manager.js";
import { getSkinAssetPath, getCommonAssetPath, SKIN } from "./config/skin-config.js";
import { getSpineAssetKeys, getSpineAssetFileName } from "./config/spine-asset-config.js";

export class AssetManager {
    constructor(scene) {
        this.scene = scene;
        this._textureAtlasKeys = null;
        this._textureAtlasSpecs = [
            { jsonPath: getSkinAssetPath("spritesheets/textures.json"), keyPrefix: `${getSkinAssetPath("spritesheets/textures.json")}::` },
            { jsonPath: getSkinAssetPath("spritesheets-punko-2/textures.json"), keyPrefix: `${getSkinAssetPath("spritesheets-punko-2/textures.json")}::` },
        ];
        // Initialize sound manager with the scene
        soundManager.initialize(scene);
    }

    /**
     * Atlas keys for the multi-sheet texture atlas, derived from the TexturePacker JSON.
     * @returns {string[]}
     */
    getTextureAtlasKeys() {
        if (this._textureAtlasKeys) return this._textureAtlasKeys;
        const keys = [];
        this._textureAtlasSpecs.forEach(({ jsonPath, keyPrefix }) => {
            const asset = typeof window !== "undefined" && window.assets && window.assets[jsonPath];
            if (!asset?.data) return;
            try {
                const jsonData = JSON.parse(atob(asset.data));
                const textures = jsonData.textures || [];
                textures.forEach((tex, i) => {
                    keys.push(`${keyPrefix}${i}-${tex.image}`);
                });
            } catch {
                // Ignore malformed atlas and continue with others.
            }
        });
        this._textureAtlasKeys = keys;
        return this._textureAtlasKeys;
    }

    /**
     * Find an atlas frame by asset key
     * @param {string} key - The asset key to look up
     * @returns {{ atlasKey: string, frameName: string, frame: object } | null}
     */
    findAtlasFrame(key) {
        // Strip common path prefixes to get the base filename
        const frameName = key.replace(/^(ui|map-elements|misc|screen-fx|punko-elements)\//, "");
        const frameNameWithExt = frameName.includes(".") ? frameName : frameName + ".png";
        // Check each texture atlas
        for (const atlasKey of this.getTextureAtlasKeys()) {
            if (this.scene.textures.exists(atlasKey)) {
                const atlas = this.scene.textures.get(atlasKey);

                let actualFrameName = null;
                if (atlas.has(frameName)) {
                    actualFrameName = frameName;
                } else if (atlas.has(frameNameWithExt)) {
                    actualFrameName = frameNameWithExt;
                }

                if (actualFrameName) {
                    return {
                        atlasKey,
                        frameName: actualFrameName,
                        frame: atlas.get(actualFrameName),
                    };
                }
            }
        }
        return null;
    }

    preload() {
        this.scene.registry?.set?.("__razorAtlasKey", null);
        this.scene.registry?.set?.("__companionsAtlasKey", null);
        this.scene.registry?.set?.("__lootboxAtlasKey", null);

        // Load sprite sheet atlas (TexturePacker format with multiple texture sheets)
        // Use custom loader that handles multi-texture format from base64. Atlas keys are derived from the JSON (index + image name).
        this._textureAtlasSpecs.forEach(({ jsonPath, keyPrefix }) => {
            const atlasAsset = typeof window !== "undefined" ? window?.assets?.[jsonPath] : null;
            if (!atlasAsset?.data) {
                return;
            }
            this.scene.load.texturePackerAtlas64(jsonPath, keyPrefix);
        });

        // All these assets are now loaded from the textures-atlas sprite sheet
        // Individual loads removed - they're in the atlas

        // Load skin-specific enemy spine assets dynamically
        const enemyAssetKeys = getSpineAssetKeys(SKIN);
        for (const assetKey of enemyAssetKeys) {
            const fileName = getSpineAssetFileName(assetKey, SKIN);
            if (!fileName) {
                console.warn(`No file name found for asset key "${assetKey}" in skin "${SKIN}"`);
                continue;
            }

            if (assetKey.endsWith("-data")) {
                // Load skeleton JSON
                this.scene.load.spineJson64(assetKey, getSkinAssetPath(`spine/${fileName}`));
            } else if (assetKey.endsWith("-atlas") || assetKey.endsWith("-white-atlas")) {
                // Load atlas (white atlas files are already in the config with " White" in the name)
                this.scene.load.spineAtlas64(assetKey, getSkinAssetPath(`spine/${fileName}`), false);
            }
        }

        // Companion spine assets from punko-2 import folder.
        const razorAtlasPath = getSkinAssetPath("spine-punko-2/All.atlas");
        const razorAtlasAsset = typeof window !== "undefined" ? window?.assets?.[razorAtlasPath] : null;
        let hasPunko2RazorAtlas = false;
        if (razorAtlasAsset?.data) {
            this.scene.load.spineAtlas64("all-atlas-punko-2", razorAtlasPath, false);
            hasPunko2RazorAtlas = true;
        } else {
            console.warn(`[AssetManager] Missing Razor atlas at "${razorAtlasPath}". Razor companion is disabled.`);
        }

        // Common spine assets (loaded from common folder, same across all skins)
        this.scene.load.spineJson64("punko-data", getSkinAssetPath("spine/Punko.json"));
        const razorJsonPathCandidates = [
            getSkinAssetPath("spine-punko-2/Razor.json"),
            getSkinAssetPath("spine/Razor.json"),
        ];
        const razorJsonPath = razorJsonPathCandidates.find(path => {
            const asset = typeof window !== "undefined" ? window?.assets?.[path] : null;
            return Boolean(asset?.data);
        });
        if (razorJsonPath && hasPunko2RazorAtlas && razorJsonPath.includes("spine-punko-2/")) {
            this.scene.load.spineJson64("razor-data", razorJsonPath);
            this.scene.registry?.set?.("__razorAtlasKey", "all-atlas-punko-2");
            this.scene.registry?.set?.("__companionsAtlasKey", "all-atlas-punko-2");
        } else if (razorJsonPath && !razorJsonPath.includes("spine-punko-2/")) {
            this.scene.load.spineJson64("razor-data", razorJsonPath);
            this.scene.registry?.set?.("__razorAtlasKey", "all-atlas");
            this.scene.registry?.set?.("__companionsAtlasKey", "all-atlas");
        } else {
            console.warn("[AssetManager] Missing Razor spine JSON. Razor companion is disabled.");
        }
        const jackJsonPathCandidates = [
            getSkinAssetPath("spine-punko-2/Jack.json"),
            getSkinAssetPath("spine/Jack.json"),
        ];
        const jackJsonPath = jackJsonPathCandidates.find(path => {
            const asset = typeof window !== "undefined" ? window?.assets?.[path] : null;
            return Boolean(asset?.data);
        });
        if (jackJsonPath && hasPunko2RazorAtlas && jackJsonPath.includes("spine-punko-2/")) {
            this.scene.load.spineJson64("jack-data", jackJsonPath);
            this.scene.registry?.set?.("__companionsAtlasKey", "all-atlas-punko-2");
        } else if (jackJsonPath && !jackJsonPath.includes("spine-punko-2/")) {
            this.scene.load.spineJson64("jack-data", jackJsonPath);
            if (!this.scene.registry?.get?.("__companionsAtlasKey")) {
                this.scene.registry?.set?.("__companionsAtlasKey", "all-atlas");
            }
        } else {
            console.warn("[AssetManager] Missing Jack spine JSON. Jack companion is disabled.");
        }
        const lootboxJsonPath = getSkinAssetPath("spine/Lootbox.json");
        const lootboxAtlasPath = getSkinAssetPath("spine/Lootbox.atlas");
        const lootboxJsonAsset = typeof window !== "undefined" ? window?.assets?.[lootboxJsonPath] : null;
        const lootboxAtlasAsset = typeof window !== "undefined" ? window?.assets?.[lootboxAtlasPath] : null;
        if (lootboxJsonAsset?.data && lootboxAtlasAsset?.data) {
            this.scene.load.spineJson64("lootbox-data", lootboxJsonPath);
            this.scene.load.spineAtlas64("lootbox-atlas", lootboxAtlasPath, false);
            this.scene.registry?.set?.("__lootboxAtlasKey", "lootbox-atlas");
        } else {
            console.warn(
                `[AssetManager] Missing Lootbox spine assets at "${lootboxJsonPath}" / "${lootboxAtlasPath}". Prize lootbox visuals are disabled.`,
            );
        }
        this.scene.load.spineJson64("effects-data", getSkinAssetPath("spine/Effects.json"));
        this.scene.load.spineJson64("fireball-data", getSkinAssetPath("spine/Fireball.json"));
        this.scene.load.spineJson64("fireball-hit-effects-data", getSkinAssetPath("spine/Fireball Hit Effects.json"));
        this.scene.load.spineJson64("lightning-bolt-data", getSkinAssetPath("spine/LightningBolt.json"));
        this.scene.load.spineJson64("snowball-data", getSkinAssetPath("spine/Snowball.json"));
        this.scene.load.spineJson64("volley-of-arrows-data", getSkinAssetPath("spine/Volley of arrows.json"));

        // Load audio assets via sound manager
        soundManager.preload();
    }

    getImage(key) {
        // Check if exists as regular texture
        if (this.scene.textures.exists(key)) {
            return this.scene.textures.get(key);
        }
        // Check if exists in any texture atlas
        const result = this.findAtlasFrame(key);
        if (result) {
            // Return a texture-like object that has source[0] for dimensions
            return {
                source: [
                    {
                        width: result.frame.width,
                        height: result.frame.height,
                    },
                ],
            };
        }
        return null;
    }

    hasAsset(key) {
        // Check if exists as regular texture
        if (this.scene.textures.exists(key)) {
            return true;
        }
        // Check if exists in any texture atlas
        return this.findAtlasFrame(key) !== null;
    }

    getAudio(key) {
        return this.scene.sound.get(key);
    }

    getJSON(key) {
        return this.scene.cache.json.get(key);
    }
}
