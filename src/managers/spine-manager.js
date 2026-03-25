import { eventBus, events } from "../game/events/eventBus.js";
export class SpineManager {
    constructor(scene) {
        this.scene = scene;
    }

    /**
     * Create a Spine GameObject in the scene
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {string} skeletonKey - Key of the loaded skeleton data
     * @param {string} atlasKey - Key of the loaded atlas (usually `${skeletonKey}-atlas`)
     * @param {string} animationName - Optional animation name to play
     * @param {boolean} loop - Whether to loop the animation
     * @param {{ parent?: Phaser.GameObjects.Layer }} [options] - If set, spine is reparented into this Layer (e.g. enemyLayer)
     * @returns {Phaser.GameObjects.Spine} The created Spine GameObject
     */
    createSpine(x, y, skeletonKey, atlasKey, animationName = null, loop = false, options = {}) {
        const spine = this.scene.add.spine(x, y, skeletonKey, atlasKey);
        const parent = options.parent;
        if (parent && typeof parent.add === "function") {
            parent.add(spine);
        }

        if (animationName) {
            spine.animationState.setAnimation(0, animationName, loop);
        }

        eventBus.emit(events.gameObject.created, spine, false);

        return spine;
    }
}
