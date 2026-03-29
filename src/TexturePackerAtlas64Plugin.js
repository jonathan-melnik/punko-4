import "phaser";

export default class TexturePackerAtlas64Plugin extends Phaser.Plugins.BasePlugin {
    constructor(pluginManager) {
        super(pluginManager);

        // Custom loader for TexturePacker multi-texture atlas from base64
        Phaser.Loader.LoaderPlugin.prototype.texturePackerAtlas64 = function (jsonPath, keyPrefix = "") {
            const jsonData = JSON.parse(atob(window.assets[jsonPath].data));
            const baseDir = jsonPath.substring(0, jsonPath.lastIndexOf("/") + 1);

            // TexturePacker JSON has a "textures" array with multiple texture sheets
            // Each texture has an "image" field and "frames" array
            jsonData.textures.forEach((texture, index) => {
                const imageFileName = texture.image; // e.g., "textures-0.webp"
                const imagePath = baseDir + imageFileName;

                // Check if the image exists in assets
                if (!window.assets[imagePath]) {
                    console.warn(`TexturePackerAtlas64: Image ${imageFileName} not found in assets`);
                    return;
                }

                // Create a filtered JSON with only frames for this texture sheet
                const filteredJson = {
                    ...jsonData,
                    textures: [{
                        image: imageFileName,
                        format: texture.format,
                        size: texture.size,
                        scale: texture.scale,
                        frames: texture.frames
                    }]
                };

                // Convert filtered JSON to string and encode as base64
                const filteredJsonString = JSON.stringify(filteredJson);
                const jsonBase64 = btoa(unescape(encodeURIComponent(filteredJsonString)));

                // Create data URIs
                const imageDataUri = `data:${window.assets[imagePath].mime};base64,${window.assets[imagePath].data}`;
                const jsonDataUri = `data:application/json;base64,${jsonBase64}`;

                // Use optional prefix + index + image name as key so multiple atlases can coexist without collisions.
                const sheetKey = `${keyPrefix}${index}-${texture.image}`;

                // Use Phaser's atlas loader with data URIs
                // Note: Phaser's load.atlas should accept data URIs
                this.atlas(sheetKey, imageDataUri, jsonDataUri);
            });

            return this;
        };
    }
}

