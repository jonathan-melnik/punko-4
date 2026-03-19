// -------------------------------------------------
// Browser Utils - Browser and window operations
// -------------------------------------------------

import { gameConfig, isProductionBuild } from "../config/game-config.js";

/**
 * Safely open an external URL using MRAID API when available
 * (required for ad network environments: AppLovin, Facebook, Moloco, AdWords, IronSource, Unity, Mintegral)
 * @param {string} url - The URL to open
 */
export function openExternalLink(url) {
    // Google Playable compatibility: use ExitApi.exit() when available.
    // This must be called directly (not wrapped in window.open) for validator compliance.
    if (window.ExitApi && typeof window.ExitApi.exit === "function") {
        try {
            window.ExitApi.exit();
            return;
        } catch (error) {
            console.warn("ExitApi.exit failed, falling back to MRAID/window open:", error);
        }
    }

    // MRAID-compliant: use mraid.open() when available (required for ad networks like Applovin)
    if (window.mraid && typeof window.mraid.open === "function") {
        try {
            window.mraid.open(url);
            return;
        } catch (error) {
            console.warn("MRAID open failed, falling back to window.open:", error);
        }
    }

    // Fallback to window.open() for non-MRAID environments (local testing, etc.)
    try {
        const newWindow = window.open(url, "_blank");

        // If window.open was blocked (returns null) or fails, fall back to current window
        if (!newWindow || newWindow.closed || typeof newWindow.closed === "undefined") {
            // Fallback: navigate in current window
            window.location.href = url;
        }
    } catch (error) {
        // If window.open throws an error, fall back to current window navigation
        console.warn("Failed to open link in new window, falling back to current window:", error);
        try {
            window.location.href = url;
        } catch (fallbackError) {
            console.error("Failed to open link:", fallbackError);
        }
    }
}

/**
 * Open the game store link
 */
export function openStoreLink() {
    if (!isProductionBuild && gameConfig.debug?.enableStoreLinkOpen !== true) {
        console.warn("Store link open disabled in non-production build");
        return;
    }

    const preferSingleStoreLink = gameConfig.preferSingleStoreLink === true;
    const ua = navigator.userAgent || "";
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);

    const selectedStoreUrl = preferSingleStoreLink
        ? gameConfig.storeUrl
        : isAndroid
            ? (gameConfig.androidStoreUrl || gameConfig.storeUrl)
            : isIOS
                ? (gameConfig.iosStoreUrl || gameConfig.storeUrl)
                : gameConfig.storeUrl;

    openExternalLink(selectedStoreUrl);
}

export default {
    openExternalLink,
    openStoreLink,
};
