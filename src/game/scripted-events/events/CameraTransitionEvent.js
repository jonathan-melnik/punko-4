class CameraTransitionEvent {
    constructor(scene, transition) {
        this.scene = scene;
        this.transition = transition;
    }

    async execute() {
        // Use the camera transition manager to execute the transition
        // The transition can be a single transition object or an array for a sequence
        if (Array.isArray(this.transition)) {
            return this.scene.cameraTransitionManager.play(this.transition);
        } else {
            return this.scene.cameraTransitionManager.executeTransition(this.transition);
        }
    }
}

export { CameraTransitionEvent };

