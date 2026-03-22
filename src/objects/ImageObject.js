import { eventBus, events } from "../game/events/eventBus.js";

/**
 * ImageObject - Extends Phaser.GameObjects.Image with design-space coordinate support
 *
 * All Phaser image methods (setAlpha, setScale, setTint, setFlip, etc.) are available directly.
 */
class ImageObject extends Phaser.GameObjects.Image {
    /**
     * Create an ImageObject. Returns null if the asset doesn't exist.
     * Use ImageObject.create() factory method for safe creation.
     */
    constructor(scene, config) {
        const { textureKey, frame } = ImageObject.getTextureKeyAndFrame(scene, config);
        super(scene, 0, 0, textureKey, frame);

        // Store custom properties
        this._isUI = config.isUI || false;
        this._layout = config.layout || null;
        this.assetKey = config.assetKey;
        this.x = config.x ?? 0;
        this.y = config.y ?? 0;
        this.scaleX = config.scaleX ?? config.scale ?? 1;
        this.scaleY = config.scaleY ?? config.scale ?? 1;
        this.setOrigin(config.origin?.x ?? 0.5, config.origin?.y ?? 0.5);
        this.setDepth(config.depth ?? 0);
        this.setAlpha(config.alpha ?? 1);
        this.setFlipX(config.flipX ?? false);
        this.setFlipY(config.flipY ?? false);
        this.setVisible(config.visible ?? true);

        if (config.tint) {
            this.setTint(config.tint);
        }

        if (config.layout) {
            this.layout = config.layout;
        }
    }

    get layout() {
        return this._layout;
    }

    set layout(value) {
        this._layout = value;
        if (this._layout) {
            this._layout(this);
        }
    }

    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }

    static getTextureKeyAndFrame(scene, cfg) {
        let textureKey = cfg.assetKey;
        let frame = null;
        // If atlasKey is explicitly provided, use it
        if (cfg.atlasKey) {
            if (!scene.textures.exists(cfg.atlasKey)) {
                return null;
            }
            const atlas = scene.textures.get(cfg.atlasKey);
            const frameName = cfg.frame || cfg.assetKey;
            const frameNameWithExt = frameName.includes(".") ? frameName : frameName + ".png";

            if (!atlas.has(frameName) && !atlas.has(frameNameWithExt)) {
                throw new Error(`ImageObject: Frame not found: ${frameName} in atlas: ${cfg.atlasKey}`);
            }
            textureKey = cfg.atlasKey;
            frame = atlas.has(frameName) ? frameName : frameNameWithExt;
        } else {
            // If no atlasKey provided, check if asset exists as regular image first
            if (scene.assets.hasAsset(cfg.assetKey) && scene.textures.exists(cfg.assetKey)) {
                textureKey = cfg.assetKey;
            } else {
                // Try to find it in the texture atlases
                const result = scene.assets.findAtlasFrame(cfg.assetKey);
                if (result) {
                    textureKey = result.atlasKey;
                    frame = result.frameName;
                } else {
                    throw new Error(`ImageObject: Frame not found: ${cfg.assetKey}`);
                }
            }
        }

        return { textureKey, frame };
    }
}

export default ImageObject;
