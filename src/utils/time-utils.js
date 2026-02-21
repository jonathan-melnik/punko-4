export async function wait(scene, duration) {
    await new Promise(resolve => {
        scene.time.delayedCall(duration, () => {
            resolve();
        });
    });
}
