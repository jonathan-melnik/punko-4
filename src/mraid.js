// MRAID SAFE WRAPPER
// Provides fallback implementation for local testing
// In production, ad networks (AppLovin, Facebook, Moloco, AdWords, IronSource, Unity, Mintegral, etc.)
// will provide their own MRAID library that replaces this wrapper

window.mraid = window.mraid || {
    getState: () => "default",
    getMaxSize: () => ({ width: window.innerWidth, height: window.innerHeight }),
    open: url => {
        // Fallback for local testing: if we're in this wrapper, we're not in a real ad network environment
        // Real ad networks will provide their own MRAID implementation, so this wrapper won't be used
        try {
            window.location.href = url;
        } catch (error) {
            console.warn("Failed to open URL:", error);
        }
    },
    setOrientationProperties: () => { },
    addEventListener: (event, callback) => {
        // For local testing: if ready event is requested and mraid.ready is true, fire immediately
        if (event === "ready" && window.mraid.ready) {
            setTimeout(callback, 0);
        } else if (event === "sizeChange") {
            window.addEventListener("resize", () => callback({ width: window.innerWidth, height: window.innerHeight }));
        } else if (event === "orientationChange") {
            window.addEventListener("orientationchange", () => callback());
        }
    },
    ready: true, // Set to true for local testing fallback
};

// If real MRAID exists, mark as ready after DOM loads
if (window.mraid && !window.mraid.ready && window.addEventListener) {
    window.addEventListener("load", () => {
        if (window.mraid && typeof window.mraid.ready !== "undefined") {
            // Real MRAID will set this; fallback does nothing
        }
    });
}
