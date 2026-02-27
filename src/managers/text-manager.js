// -------------------------------------------------
// Text Manager - Handles text creation and layout updates from config
// -------------------------------------------------

import TextObject from "../objects/TextObject.js";

export class TextManager {
    constructor(scene) {
        this.scene = scene;
        this.textObjects = [];
    }

    /**
     * Add a text element from a configuration object
     * @param {Object} config - Configuration object with text properties
     * @param {string} config.text - The text content to display
     * @param {number} config.x - X position in design-space coordinates
     * @param {number} config.y - Y position in design-space coordinates
     * @param {string|number} [config.fontSize] - Font size (default: "16px")
     * @param {string} [config.fill] - Fill color (default: "#ffffff")
     * @param {string} [config.fontFamily] - Font family (default: "'Lilita One', Arial, sans-serif")
     * @param {string} [config.align] - Text alignment (default: "left")
     * @param {string} [config.strokeColor] - Stroke color (default: "#000000")
     * @param {number} [config.strokeThickness] - Stroke thickness in pixels (default scales with font size)
     * @param {Object} [config.origin] - Origin point {x, y} (default: {x: 0.5, y: 0.5})
     * @param {number} [config.depth] - Depth/layer (default: 0)
     * @param {number} [config.alpha] - Alpha/opacity (default: 1)
     * @param {boolean} [config.isUI] - Whether this is a UI element (default: false)
     * @returns {TextObject} The created text object
     */
    addText(config) {
        const textObject = new TextObject(this.scene, config);
        this.textObjects.push(textObject);
        return textObject;
    }
}
