import { eventBus, events } from "../game/events/eventBus.js";
import { screenUtils } from "../utils/screen-utils.js";

/**
 * ShapeObject - Extends Phaser.GameObjects.Graphics for custom shape drawing
 *
 * This is a base class for shapes that require custom drawing via Graphics.
 * For simple rectangles/circles, prefer RectangleShape or CircleShape which extend
 * Phaser's optimized shape primitives.
 */
export class ShapeObject extends Phaser.GameObjects.Graphics {
    constructor(scene, config) {
        // Call Phaser's Graphics constructor
        super(scene);

        // Add to scene's display list
        scene.add.existing(this);

        // Apply defaults
        const cfg = {
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            radius: 1,
            fillAlpha: 1,
            depth: 0,
            isUI: false,
            visible: true,
            alpha: 1,
            space: "design",
            origin: { x: 0.5, y: 0.5 },
            managed: false,
            ...config,
        };

        // Store custom properties
        this._designX = cfg.x;
        this._designY = cfg.y;
        this._designWidth = cfg.width;
        this._designHeight = cfg.height;
        this._designRadius = cfg.radius;
        this._space = cfg.space;
        this._origin = cfg.origin;
        this._isUI = cfg.isUI;
        this._managed = cfg.managed;

        // Apply properties
        this.setDepth(cfg.depth);
        this.setVisible(cfg.visible);
        this.setAlpha(cfg.alpha);

        // Emit event for camera assignment
        eventBus.emit(events.gameObject.created, this);
    }

    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }
}
