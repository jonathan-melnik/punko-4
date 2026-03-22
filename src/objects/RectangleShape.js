import { eventBus, events } from "../game/events/eventBus.js";
import { screenUtils } from "../utils/screen-utils.js";

/**
 * RectangleShape - Extends Phaser.GameObjects.Rectangle with design-space coordinate support
 *
 * All Phaser rectangle methods (setAlpha, setDepth, setVisible, etc.) are available directly.
 */
export class RectangleShape extends Phaser.GameObjects.Rectangle {
    constructor(scene, config) {
        // Apply defaults
        const cfg = {
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            fillColor: 0xffffff,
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

        // Store design-space values for transformation
        const designX = cfg.x;
        const designY = cfg.y;
        const designWidth = cfg.width;
        const designHeight = cfg.height;

        // Transform coordinates based on space
        const pos = RectangleShape._transformPosition(cfg.space, designX, designY, scene);
        const size = RectangleShape._transformSize(cfg.space, designWidth, designHeight, scene);

        // Call Phaser's Rectangle constructor
        super(scene, pos.x, pos.y, size.width, size.height, cfg.fillColor, cfg.fillAlpha);

        // Add to scene's display list
        scene.add.existing(this);

        // Apply additional properties
        this.setOrigin(cfg.origin.x, cfg.origin.y);
        this.setDepth(cfg.depth);
        this.setVisible(cfg.visible);
        this.setAlpha(cfg.alpha);

        // Store custom properties
        this._designX = designX;
        this._designY = designY;
        this._designWidth = designWidth;
        this._designHeight = designHeight;
        this._space = cfg.space;
        this._origin = cfg.origin;
        this._isUI = cfg.isUI;
        this._managed = cfg.managed;
        this.layout =
            cfg.space === "screen"
                ? self => {
                    if (self.active && !self._managed) self.performLayout();
                }
                : null;

        // Emit event for camera assignment
        eventBus.emit(events.gameObject.created, this);
    }

    static _transformPosition(space, x, y, scene) {
        if (space === "design") return { x, y };
        if (space === "screen") {
            return {
                x: x * scene.cameras.main._width,
                y: y * scene.cameras.main._height,
            };
        }
        return { x, y };
    }

    static _transformSize(space, width, height, scene) {
        if (space === "design") return { width, height };
        if (space === "screen") {
            return {
                width: width * scene.cameras.main._width,
                height: height * scene.cameras.main._height,
            };
        }
        return { width, height };
    }

    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }

    performLayout() {
        const pos = RectangleShape._transformPosition(this._space, this._designX, this._designY, this.scene);
        const size = RectangleShape._transformSize(this._space, this._designWidth, this._designHeight, this.scene);

        this.setPosition(pos.x, pos.y);
        this.setSize(size.width, size.height);
    }
}
