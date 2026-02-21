import { eventBus, events } from "../game/eventBus.js";
export class SpineManager {
    constructor(scene) {
        this.scene = scene;
        this.spineObjects = [];
    }

    /**
     * Create a Spine GameObject in the scene
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {string} skeletonKey - Key of the loaded skeleton data
     * @param {string} atlasKey - Key of the loaded atlas (usually `${skeletonKey}-atlas`)
     * @param {string} animationName - Optional animation name to play
     * @param {boolean} loop - Whether to loop the animation
     * @returns {Phaser.GameObjects.Spine} The created Spine GameObject
     */
    createSpineObject(x, y, skeletonKey, atlasKey, animationName = null, loop = false) {
        const spineObject = this.scene.add.spine(x, y, skeletonKey, atlasKey);

        if (animationName) {
            spineObject.animationState.setAnimation(0, animationName, loop);
        }

        eventBus.emit(events.gameObject.created, spineObject, false);

        return spineObject;
    }
}
