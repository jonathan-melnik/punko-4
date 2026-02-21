import { RectangleShape } from "../objects/RectangleShape.js";
import { CircleShape } from "../objects/CircleShape.js";
import { GradientRectangleShape } from "../objects/GradientRectangleShape.js";
import { ShapeObject } from "../objects/ShapeObject.js";

export class ShapeManager {
    constructor(scene) {
        this.scene = scene;
        this.shapeObjects = [];
    }

    addShape(config) {
        const shapeObject = new ShapeObject(this.scene, config);
        this.shapeObjects.push(shapeObject);
        return shapeObject;
    }

    /**
     * Add a rectangle from a configuration object
     * @param {Object} config - Configuration object with rectangle properties
     * @param {number} config.x - X position in design-space coordinates
     * @param {number} config.y - Y position in design-space coordinates
     * @param {number} config.width - Width in design-space coordinates
     * @param {number} config.height - Height in design-space coordinates
     * @param {number} config.fillColor - Fill color (hex value, e.g. 0x29364c)
     * @param {number} [config.fillAlpha] - Fill alpha/opacity (default: 1)
     * @param {Object} [config.origin] - Origin point {x, y} (default: {x: 0.5, y: 0.5})
     * @param {number} [config.depth] - Depth/layer (default: 0)
     * @param {boolean} [config.isUI] - Whether this is a UI element (default: false)
     * @returns {RectangleShape} The created rectangle shape object
     */
    addRectangle(config) {
        const rectangleShape = new RectangleShape(this.scene, config);
        this.shapeObjects.push(rectangleShape);
        return rectangleShape;
    }

    /**
     * Add a circle from a configuration object
     * @param {Object} config - Configuration object with circle properties
     * @param {number} config.x - X position in design-space coordinates
     * @param {number} config.y - Y position in design-space coordinates
     * @param {number} config.radius - Radius in design-space coordinates
     * @param {number} config.fillColor - Fill color (hex value, e.g. 0xff0000)
     * @param {number} [config.fillAlpha] - Fill alpha/opacity (default: 1)
     * @param {Object} [config.origin] - Origin point {x, y} (default: {x: 0.5, y: 0.5})
     * @param {number} [config.depth] - Depth/layer (default: 0)
     * @param {boolean} [config.isUI] - Whether this is a UI element (default: false)
     * @returns {CircleShape} The created circle shape object
     */
    addCircle(config) {
        const circleShape = new CircleShape(this.scene, config);
        this.shapeObjects.push(circleShape);
        return circleShape;
    }

    /**
     * Add a gradient rectangle from a configuration object
     * @param {Object} config - Configuration object with gradient rectangle properties
     * @param {number} [config.x] - X position in design-space coordinates (default: 0, ignored if useScreenSpace is true)
     * @param {number} [config.y] - Y position in design-space coordinates (default: 0, ignored if useScreenSpace is true)
     * @param {number} [config.width] - Width in design-space coordinates (ignored if useScreenSpace is true)
     * @param {number} [config.height] - Height in design-space coordinates (ignored if useScreenSpace is true)
     * @param {number} config.topLeftColor - Top-left gradient color (hex value, e.g. 0x009aec)
     * @param {number} config.topRightColor - Top-right gradient color (hex value, e.g. 0x009aec)
     * @param {number} config.bottomLeftColor - Bottom-left gradient color (hex value, e.g. 0x00d8d5)
     * @param {number} config.bottomRightColor - Bottom-right gradient color (hex value, e.g. 0x00d8d5)
     * @param {number} [config.fillAlpha] - Fill alpha/opacity (default: 1)
     * @param {number} [config.depth] - Depth/layer (default: 0)
     * @param {boolean} [config.isUI] - Whether this is a UI element (default: false)
     * @param {boolean} [config.useScreenSpace] - Use screen-space coordinates directly (default: false)
     * @param {boolean} [config.visible] - Initial visibility (default: true)
     * @param {number} [config.alpha] - Initial alpha (default: 1)
     * @returns {GradientRectangleShape} The created gradient rectangle shape object
     */
    addGradientRectangle(config) {
        const gradientShape = new GradientRectangleShape(this.scene, config);
        this.shapeObjects.push(gradientShape);
        return gradientShape;
    }

    /**
     * Update all shapes that were created through this manager
     * Recalculates positions and sizes based on stored configs
     */
    layout() {
        this.shapeObjects.forEach(shapeObject => {
            if (shapeObject.layout) {
                shapeObject.layout(shapeObject);
            }
        });
    }
}
