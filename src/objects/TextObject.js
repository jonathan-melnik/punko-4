import { eventBus, events } from "../game/events/eventBus.js";
import { screenUtils } from "../utils/screen-utils.js";

/**
 * TextObject - Extends Phaser.GameObjects.Text with design-space coordinate support
 *
 * All Phaser text methods (setAlpha, setScale, setOrigin, etc.) are available directly.
 */
class TextObject extends Phaser.GameObjects.Text {
    constructor(scene, config) {
        // Apply defaults
        const cfg = {
            id: null,
            text: "",
            x: 0,
            y: 0,
            fontSize: 16,
            fill: "#ffffff",
            fontFamily: "'Lilita One', Arial, sans-serif",
            align: "left",
            fontStyle: null,
            strokeColor: "#000000",
            strokeThickness: null,
            origin: { x: 0.5, y: 0.5 },
            depth: 0,
            alpha: 1,
            isUI: false,
            visible: true,
            scale: 1,
            ...config,
        };

        // Store design-space coordinates
        const designX = cfg.x;
        const designY = cfg.y;

        // Convert position for UI elements
        const pos = cfg.isUI ? screenUtils.designToScreenPosition(designX, designY) : { x: designX, y: designY };

        // Parse font size
        const fontSizeValue = typeof cfg.fontSize === "number" ? cfg.fontSize : parseInt(String(cfg.fontSize), 10) || 16;

        // Build style object
        const style = {
            fontSize: fontSizeValue,
            fill: cfg.fill,
            fontFamily: cfg.fontFamily,
            align: cfg.align,
            stroke: cfg.strokeColor,
            strokeThickness: cfg.strokeThickness ?? 0,
        };
        if (cfg.fontStyle) {
            style.fontStyle = cfg.fontStyle;
        }

        // Call Phaser's Text constructor
        super(scene, pos.x, pos.y, cfg.text, style);

        this.id = cfg.id;

        // Add to scene's display list
        scene.add.existing(this);

        // Apply additional properties
        this.setOrigin(cfg.origin.x, cfg.origin.y);
        this.setDepth(cfg.depth);
        this.setAlpha(cfg.alpha);
        this.setScale(cfg.scale);
        this.setVisible(cfg.visible);

        // Store custom properties for layout
        this.x = designX;
        this.y = designY;
        this._isUI = cfg.isUI;

        // Emit event so CameraManager can assign the correct camera
        eventBus.emit(events.gameObject.created, this);
    }

    /**
     * Whether this is a UI element (affects coordinate conversion)
     */
    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }
}

export default TextObject;
