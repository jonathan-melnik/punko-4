class WaitEvent {
    constructor(scene, duration) {
        this.scene = scene;
        this.duration = duration;
    }

    execute() {
        return new Promise(resolve => {
            this.scene.time.delayedCall(this.duration, () => {
                resolve();
            });
        });
    }
}

export { WaitEvent };

