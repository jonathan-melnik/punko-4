import { eventBus, events } from "../game/events/eventBus.js";
import { screenUtils } from "../utils/screen-utils.js";

/**
 * CircleShape - Extends Phaser.GameObjects.Arc with design-space coordinate support
 *
 * All Phaser arc/circle methods (setAlpha, setDepth, setVisible, etc.) are available directly.
 */
export class CircleShape extends Phaser.GameObjects.Arc {
    constructor(scene, config) {
        // Apply defaults
        const cfg = {
            x: 0,
            y: 0,
            radius: 1,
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
        const designRadius = cfg.radius;

        // Transform coordinates based on space
        const pos = CircleShape._transformPosition(cfg.space, designX, designY, scene);
        const radius = CircleShape._transformRadius(cfg.space, designRadius, scene);

        // Call Phaser's Arc constructor (Arc is the base class for circles)
        // Arc(scene, x, y, radius, startAngle, endAngle, anticlockwise, fillColor, fillAlpha)
        super(scene, pos.x, pos.y, radius, 0, 360, false, cfg.fillColor, cfg.fillAlpha);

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
        this._designRadius = designRadius;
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

    static _transformRadius(space, radius, scene) {
        if (space === "design") return radius;
        if (space === "screen") return radius * scene.cameras.main._width;
        return radius;
    }

    get isUI() {
        return this._isUI;
    }

    set isUI(value) {
        this._isUI = value;
        eventBus.emit(events.gameObject.isUIChanged, this);
    }

    performLayout() {
        const pos = CircleShape._transformPosition(this._space, this._designX, this._designY, this.scene);
        const radius = CircleShape._transformRadius(this._space, this._designRadius, this.scene);

        this.setPosition(pos.x, pos.y);
        this.setRadius(radius);
    }
}
