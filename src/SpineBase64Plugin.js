import "phaser";

export default class SpineBase64Plugin extends Phaser.Plugins.BasePlugin {
    constructor(pluginManager) {
        super(pluginManager);

        const getAssetRecordOrThrow = (kind, key, path) => {
            const assets = window?.assets;
            const asset = assets?.[path];
            if (asset?.data) {
                return asset;
            }

            const allAssetPaths = Object.keys(assets ?? {});
            const fileName = typeof path === "string" ? path.split("/").pop() : "";
            const fileStem = fileName ? fileName.replace(/\.[^/.]+$/, "") : "";
            const similarPaths = fileStem
                ? allAssetPaths.filter((candidate) => candidate.includes(fileStem)).slice(0, 12)
                : [];

            console.error(`[SpineBase64Plugin] Missing ${kind} base64 asset`, {
                key,
                path,
                hasAssetsObject: Boolean(assets),
                knownAssetCount: allAssetPaths.length,
                similarPaths,
            });
            throw new Error(`[SpineBase64Plugin] Missing ${kind} base64 asset for key "${key}" at "${path}"`);
        };

        // JSON
        Phaser.Loader.LoaderPlugin.prototype.spineJson64 = function (jsonKey, jsonPath) {
            const jsonAsset = getAssetRecordOrThrow("json", jsonKey, jsonPath);
            let jsonData;
            try {
                jsonData = JSON.parse(atob(jsonAsset.data));
            } catch (error) {
                console.error("[SpineBase64Plugin] Failed to decode/parse spine JSON asset", {
                    key: jsonKey,
                    path: jsonPath,
                    error: error?.message ?? error,
                });
                throw error;
            }
            this.scene.game.cache.json.add(jsonKey, jsonData);

            return this;
        };

        // ATLAS
        Phaser.Loader.LoaderPlugin.prototype.spineAtlas64 = function (atlasKey, atlasPath, premultipliedAlpha = false) {
            const atlasAsset = getAssetRecordOrThrow("atlas", atlasKey, atlasPath);
            let atlasString;
            try {
                atlasString = atob(atlasAsset.data);
            } catch (error) {
                console.error("[SpineBase64Plugin] Failed to decode spine atlas asset", {
                    key: atlasKey,
                    path: atlasPath,
                    error: error?.message ?? error,
                });
                throw error;
            }

            const dir = atlasPath.substring(0, atlasPath.lastIndexOf("/") + 1);
            const atlasLines = atlasString.split("\n");

            // Check if texture is power-of-2 (required for mipmaps)
            let isPowerOf2 = false;
            let textureWidth = 0;
            let textureHeight = 0;

            // Find the texture size from the atlas
            for (let i = 0; i < atlasLines.length; i++) {
                const line = atlasLines[i].trim();
                if (line.startsWith("size:")) {
                    const sizeMatch = line.match(/size:(\d+),(\d+)/);
                    if (sizeMatch) {
                        textureWidth = parseInt(sizeMatch[1], 10);
                        textureHeight = parseInt(sizeMatch[2], 10);
                        // Check if both dimensions are powers of 2
                        isPowerOf2 = (textureWidth & (textureWidth - 1)) === 0 &&
                            (textureHeight & (textureHeight - 1)) === 0 &&
                            textureWidth > 0 && textureHeight > 0;
                        break;
                    }
                }
            }

            // Get the current mipmap filter from render settings
            const mipmapFilter = window.renderSettings?.mipmapFilter || "LINEAR_MIPMAP_LINEAR";

            // Map Phaser mipmap filter to Spine atlas filter format
            const filterMap = {
                "LINEAR_MIPMAP_LINEAR": "MipMapLinearLinear",
                "LINEAR_MIPMAP_NEAREST": "MipMapLinearNearest",
                "NEAREST_MIPMAP_LINEAR": "MipMapNearestLinear",
                "NEAREST_MIPMAP_NEAREST": "MipMapNearestNearest",
                "LINEAR": "Linear",
                "NEAREST": "Nearest"
            };

            // Only use mipmap filters if texture is power-of-2, otherwise use Linear
            let spineFilter;
            if (isPowerOf2 && (mipmapFilter.startsWith("LINEAR_MIPMAP") || mipmapFilter.startsWith("NEAREST_MIPMAP"))) {
                spineFilter = filterMap[mipmapFilter] || "MipMapLinearLinear";
            } else {
                // For non-power-of-2 textures, use Linear filter (best quality without mipmaps)
                spineFilter = "Linear";
            }

            // Replace filter lines in atlas to apply the appropriate filter
            // Format: filter:MinFilter,MagFilter
            atlasString = atlasString.replace(
                /filter:(\w+),(\w+)/g,
                `filter:${spineFilter},${spineFilter}`
            );

            this.scene.game.cache.text.add(atlasKey, {
                data: atlasString,
                premultipliedAlpha: premultipliedAlpha,
            });

            // Parse all texture files from the atlas
            // Texture filenames appear on lines that are followed by "size:" on the next line
            const textureKeys = [];
            for (let i = 0; i < atlasLines.length; i++) {
                const line = atlasLines[i].trim();
                // Check if this line looks like a texture filename (ends with .png or .webp)
                // and the next line starts with "size:"
                if (
                    (line.endsWith(".png") || line.endsWith(".webp")) &&
                    i + 1 < atlasLines.length &&
                    atlasLines[i + 1].trim().startsWith("size:")
                ) {
                    textureKeys.push(line);
                }
            }

            // Load each texture image
            textureKeys.forEach(textureKey => {
                const imagePath = dir + textureKey;

                if (window?.assets?.[imagePath]) {
                    const imageBase64 = window.assets[imagePath].data;
                    const imageDataUri = `data:${window.assets[imagePath].mime};base64,${imageBase64}`;
                    this.image(`${atlasKey}!${textureKey}`, imageDataUri);
                } else {
                    console.error("[SpineBase64Plugin] Missing atlas texture image asset", {
                        atlasKey,
                        atlasPath,
                        textureKey,
                        imagePath,
                    });
                }
            });
        };
    }
}
