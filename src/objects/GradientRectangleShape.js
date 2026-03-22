import { eventBus, events } from "../game/events/eventBus.js";
import { screenUtils } from "../utils/screen-utils.js";

/**
 * GradientRectangleShape - Extends Phaser.GameObjects.Graphics for gradient rectangle rendering
 *
 * Note: This extends Graphics rather than Rectangle because Phaser doesn't have a built-in
 * gradient rectangle. We draw the gradient manually.
 */
export class GradientRectangleShape extends Phaser.GameObjects.Graphics {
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
            topLeftColor: 0xffffff,
            topRightColor: 0xffffff,
            bottomLeftColor: 0xffffff,
            bottomRightColor: 0xffffff,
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
        this._topLeftColor = cfg.topLeftColor;
        this._topRightColor = cfg.topRightColor;
        this._bottomLeftColor = cfg.bottomLeftColor;
        this._bottomRightColor = cfg.bottomRightColor;
        this._fillAlpha = cfg.fillAlpha;
        this._space = cfg.space;
        this._origin = cfg.origin;
        this._isUI = cfg.isUI;
        this._managed = cfg.managed;

        // Apply properties
        this.setDepth(cfg.depth);
        this.setVisible(cfg.visible);
        this.setAlpha(cfg.alpha);

        // Draw initial gradient
        this._drawGradient();

        this.layout =
            cfg.space === "screen"
                ? self => {
                    if (self.active && !self._managed) self.performLayout();
                }
                : null;

        // Emit event for camera assignment
        eventBus.emit(events.gameObject.created, this);
    }

    _getViewportDesignBounds() {
        const left = screenUtils.getViewportLeftInDesign();
        const top = screenUtils.getViewportTopInDesign();
        const right = screenUtils.getViewportRightInDesign();
        const bottom = screenUtils.getViewportBottomInDesign();
        return { left, top, width: right - left, height: bottom - top };
    }

    _transformPosition(x, y) {
        if (this._space === "design") return { x, y };
        if (this._space === "screen") {
            const vp = this._getViewportDesignBounds();
            return {
                x: vp.left + x * vp.width,
                y: vp.top + y * vp.height,
            };
        }
        return { x, y };
    }

    _transformSize(width, height) {
        if (this._space === "design") return { width, height };
        if (this._space === "screen") {
            const vp = this._getViewportDesignBounds();
            return {
                width: width * vp.width,
                height: height * vp.height,
            };
        }
        return { width, height };
    }

    _drawGradient() {
        const pos = this._transformPosition(this._designX, this._designY);
        const size = this._transformSize(this._designWidth, this._designHeight);

        this.clear();
        this.fillGradientStyle(this._topLeftColor, this._topRightColor, this._bottomLeftColor, this._bottomRightColor, this._fillAlpha);
        this.fillRect(pos.x - size.width * this._origin.x, pos.y - size.height * this._origin.y, size.width, size.height);
    }

    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }

    performLayout() {
        this._drawGradient();
    }
}
