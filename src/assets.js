import { soundManager } from "./managers/sound-manager.js";
import { getSkinAssetPath, getCommonAssetPath, SKIN } from "./config/skin-config.js";
import { getSpineAssetKeys, getSpineAssetFileName } from "./config/spine-asset-config.js";

// All texture atlas keys for multi-texture support
const TEXTURE_ATLASES = [
    "textures-atlas",
    "textures-atlas-1",
    "textures-atlas-2",
    "textures-atlas-3",
    "textures-atlas-4",
    "textures-atlas-5",
    "textures-atlas-6",
];

export class AssetManager {
    constructor(scene) {
        this.scene = scene;
        // Initialize sound manager with the scene
        soundManager.initialize(scene);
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
        for (const atlasKey of TEXTURE_ATLASES) {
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
        // Load sprite sheet atlas (TexturePacker format with multiple texture sheets)
        // Use custom loader that handles multi-texture format from base64
        this.scene.load.texturePackerAtlas64("textures-atlas", getSkinAssetPath("spritesheets/textures.json"));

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

        // Common spine assets (loaded from common folder, same across all skins)
        this.scene.load.spineJson64("punko-data", getSkinAssetPath("spine/Punko.json"));
        this.scene.load.spineJson64("archer-data", getSkinAssetPath("spine/Archer.json"));
        this.scene.load.spineJson64("effects-data", getSkinAssetPath("spine/Effects.json"));
        this.scene.load.spineJson64("fireball-data", getCommonAssetPath("spine/Fireball.json"));
        this.scene.load.spineAtlas64("fireball-atlas", getCommonAssetPath("spine/Fireball.atlas"), false);
        this.scene.load.spineJson64("lightning-bolt-data", getCommonAssetPath("spine/LightningBolt.json"));
        this.scene.load.spineAtlas64("lightning-bolt-atlas", getCommonAssetPath("spine/LightningBolt.atlas"), false);
        this.scene.load.spineJson64("volley-of-arrows-data", getCommonAssetPath("spine/Volley of arrows.json"));
        this.scene.load.spineAtlas64("volley-of-arrows-atlas", getCommonAssetPath("spine/Volley of arrows.atlas"), false);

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
