export class InputManager {
  constructor(scene, onTapCallback, onPointerDownCallback, onPointerMoveCallback, onPointerUpCallback) {
    this.scene = scene;
    this.onTapCallback = onTapCallback;
    this.onPointerDownCallback = onPointerDownCallback;
    this.onPointerMoveCallback = onPointerMoveCallback;
    this.onPointerUpCallback = onPointerUpCallback;
    this.isPointerDown = false;

    // Callback for when drag should be forcefully cancelled (e.g., pointer left game, tab lost focus)
    this.onDragCancelCallback = null;

    // Bound handlers for cleanup
    this._boundVisibilityChange = this._handleVisibilityChange.bind(this);
    this._boundWindowBlur = this._handleWindowBlur.bind(this);
  }

  /**
   * Set callback for drag cancellation events
   * @param {Function} callback - Called when drag should be cancelled
   */
  setDragCancelCallback(callback) {
    this.onDragCancelCallback = callback;
  }

  setup() {
    // Handle pointer down
    this.scene.input.on("pointerdown", (pointer) => {
      this.isPointerDown = true;
      if (this.onPointerDownCallback) {
        this.onPointerDownCallback(pointer);
      }
      // Also call tap callback for backward compatibility
      if (this.onTapCallback) {
        this.onTapCallback(pointer);
      }
    }, this.scene);

    // Handle pointer move
    this.scene.input.on("pointermove", (pointer) => {
      if (this.isPointerDown && this.onPointerMoveCallback) {
        this.onPointerMoveCallback(pointer);
      }
    }, this.scene);

    // Handle pointer up
    this.scene.input.on("pointerup", (pointer) => {
      if (this.isPointerDown) {
        this.isPointerDown = false;
        if (this.onPointerUpCallback) {
          this.onPointerUpCallback(pointer);
        }
      }
    }, this.scene);

    // Handle pointer up outside game canvas (Phaser 3 specific event)
    this.scene.input.on("pointerupoutside", (pointer) => {
      if (this.isPointerDown) {
        this.isPointerDown = false;
        // Cancel any active drag since pointer was released outside
        if (this.onDragCancelCallback) {
          this.onDragCancelCallback();
        }
      }
    }, this.scene);

    // Handle game out (pointer left the game canvas while pressed)
    this.scene.input.on("gameout", (time, event) => {
      // Don't immediately cancel - user might come back
      // But if they release outside, pointerupoutside will handle it
    }, this.scene);

    // Handle visibility change (tab switch, minimize, etc.)
    document.addEventListener("visibilitychange", this._boundVisibilityChange);

    // Handle window blur (clicking outside browser window)
    window.addEventListener("blur", this._boundWindowBlur);

    // Handle touch cancel (incoming call, multi-touch conflict, etc.)
    this.scene.input.on("pointercancel", (pointer) => {
      if (this.isPointerDown) {
        this.isPointerDown = false;
        if (this.onDragCancelCallback) {
          this.onDragCancelCallback();
        }
      }
    }, this.scene);
  }

  /**
   * Handle visibility change (tab hidden/shown)
   */
  _handleVisibilityChange() {
    if (document.hidden && this.isPointerDown) {
      this.isPointerDown = false;
      if (this.onDragCancelCallback) {
        this.onDragCancelCallback();
      }
    }
  }

  /**
   * Handle window blur (lost focus)
   */
  _handleWindowBlur() {
    if (this.isPointerDown) {
      this.isPointerDown = false;
      if (this.onDragCancelCallback) {
        this.onDragCancelCallback();
      }
    }
  }

  /**
   * Clean up event listeners
   */
  destroy() {
    document.removeEventListener("visibilitychange", this._boundVisibilityChange);
    window.removeEventListener("blur", this._boundWindowBlur);
  }
}

