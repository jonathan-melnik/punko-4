// -------------------------------------------------
// Image Manager - Handles image creation and layout updates from config
// -------------------------------------------------

import ImageObject from "../objects/ImageObject.js";
import { eventBus, events } from "../game/events/eventBus.js";
export class ImageManager {
    constructor(scene) {
        this.scene = scene;
        this.imageObjects = [];
    }

    addImageObject(imageObject) {
        // Return null if image creation failed
        if (!imageObject) {
            return null;
        }
        this.imageObjects.push(imageObject);
        // Add to scene's display list
        this.scene.add.existing(imageObject);
        // Emit event so CameraManager can assign the correct camera
        eventBus.emit(events.gameObject.created, imageObject);
        return imageObject;
    }

    addImageWithConfig(config) {
        const imageObject = new ImageObject(this.scene, config);
        return this.addImageObject(imageObject);
    }

    /**
     * Update all images that were created through this manager
     * Recalculates positions and scales based on stored configs
     */
    layout() {
        this.imageObjects.forEach(imageObject => {
            if (imageObject.layout) {
                imageObject.layout(imageObject);
            }
        });
    }

    /**
     * Destroy an image and remove it from the manager's tracking
     * @param {ImageObject} imageObject - The image object to destroy
     */
    destroyImage(imageObject) {
        const index = this.imageObjects.indexOf(imageObject);
        if (index !== -1) {
            this.imageObjects.splice(index, 1);
        }
        if (imageObject) {
            imageObject.destroy();
        }
    }
}
