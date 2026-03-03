import { eventBus, events } from "../../eventBus.js";

const TARGET_EFFECT_FRAME_KEYS = [
    "laser-hit-1.png",
    "laser-hit-2.png",
    "laser-hit-3.png",
    "laser-hit-4.png",
    "laser-hit-5.png",
    "laser-hit-6.png",
    "laser-hit-7.png",
    "laser-hit-8.png",
    "laser-hit-9.png",
    "laser-hit-10.png",
];
const FRAME_STEP_MS = 100;

export class AlienLaserHitTargetEffect {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.depth = options.depth ?? 14;
        this.offsetY = options.offsetY ?? -10;
        this.scale = options.scale ?? 0.5;
        this.randomizeFrames = options.randomizeFrames ?? true;
        this.frames = this.loadFrames();
        this.slots = [];
    }

    setRandomizeFrames(enabled) {
        this.randomizeFrames = !!enabled;
    }

    loadFrames() {
        const frames = [];
        for (const key of TARGET_EFFECT_FRAME_KEYS) {
            const frame = this.scene.assets.findAtlasFrame(key);
            if (!frame) {
                console.warn(`[Alien] Target effect frame not found: ${key}`);
                continue;
            }
            frames.push(frame);
        }
        return frames;
    }

    createSlot() {
        const container = this.scene.add.container(0, 0);
        container.setDepth(this.depth);
        container.setVisible(false);
        eventBus.emit(events.gameObject.created, container, false);

        const slot = {
            container,
            sprite: null,
            tweens: [],
            frameTimer: null,
            frameIndex: 0,
            active: false,
        };

        if (this.frames.length > 0) {
            const firstFrame = this.frames[0];
            slot.sprite = this.scene.add.image(0, 0, firstFrame.atlasKey, firstFrame.frameName);
            slot.container.add(slot.sprite);
            this.resetSlotVisual(slot);
        }

        return slot;
    }

    ensureSlots(requiredCount) {
        while (this.slots.length < requiredCount) {
            this.slots.push(this.createSlot());
        }
    }

    getFrameByIndex(index) {
        if (this.frames.length === 0) return null;
        const safeIndex = ((index % this.frames.length) + this.frames.length) % this.frames.length;
        return this.frames[safeIndex];
    }

    resetSlotVisual(slot) {
        if (!slot.sprite) return;
        slot.sprite.setVisible(false);
        slot.sprite.setAlpha(0);
        slot.sprite.setScale(0.01);
        slot.sprite.setRotation(0);
    }

    startSlot(slot) {
        if (slot.active || !slot.sprite) return;
        slot.active = true;
        this.resetSlotVisual(slot);
        this.stopSlotAnimation(slot);

        slot.frameIndex = this.randomizeFrames ? this.getRandomFrameIndex(-1) : 0;
        this.applySlotFrame(slot);
        this.startSlotAnimation(slot);

        slot.sprite.setVisible(true);
        slot.sprite.setAlpha(1);
        slot.sprite.setScale(this.scale);
        slot.tweens.push(this.scene.tweens.add({
            targets: slot.sprite,
            scale: { from: this.scale * 0.8, to: this.scale * 1 },
            duration: 60,
            yoyo: true,
            repeat: -1,
            ease: "Quad.easeInOut",
        }));
    }

    applySlotFrame(slot) {
        const frame = this.getFrameByIndex(slot.frameIndex);
        if (!frame || !slot.sprite) return;
        slot.sprite.setTexture(frame.atlasKey, frame.frameName);
    }

    startSlotAnimation(slot) {
        if (!slot.sprite || this.frames.length <= 1) return;
        slot.frameTimer = this.scene.time.addEvent({
            delay: FRAME_STEP_MS,
            loop: true,
            callback: () => {
                if (!slot.active) return;
                if (this.randomizeFrames) {
                    slot.frameIndex = this.getRandomFrameIndex(slot.frameIndex);
                } else {
                    slot.frameIndex = (slot.frameIndex + 1) % this.frames.length;
                }
                this.applySlotFrame(slot);
            },
        });
    }

    getRandomFrameIndex(previousIndex) {
        if (this.frames.length === 0) return 0;
        if (this.frames.length === 1) return 0;
        let nextIndex = previousIndex;
        while (nextIndex === previousIndex) {
            nextIndex = Math.floor(Math.random() * this.frames.length);
        }
        return nextIndex;
    }

    stopSlotAnimation(slot) {
        if (!slot.frameTimer) return;
        slot.frameTimer.remove(false);
        slot.frameTimer = null;
    }

    stopSlot(slot) {
        if (!slot.active && !slot.container.visible) return;
        this.stopSlotAnimation(slot);
        for (const tween of slot.tweens) {
            tween?.remove();
        }
        slot.tweens.length = 0;
        slot.active = false;
        slot.container.setVisible(false);
        this.resetSlotVisual(slot);
    }

    showTargets(primary, extras = []) {
        const targets = [primary, ...extras];
        this.ensureSlots(targets.length);
        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            if (i >= targets.length) {
                this.stopSlot(slot);
                continue;
            }
            const targetPoint = targets[i];
            if (!targetPoint) {
                this.stopSlot(slot);
                continue;
            }
            slot.container.setPosition(targetPoint.x, targetPoint.y + this.offsetY);
            slot.container.setVisible(true);
            this.startSlot(slot);
        }
    }

    clear() {
        for (const slot of this.slots) {
            this.stopSlot(slot);
        }
    }

    destroy() {
        this.clear();
        for (const slot of this.slots) {
            slot.container?.destroy(true);
        }
        this.slots.length = 0;
    }
}
