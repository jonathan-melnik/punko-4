// -------------------------------------------------
// Remote Logger - Posts logs to a desktop server over WiFi
// Usage: import { remoteLog, remotePerfSnapshot } from "../utils/remote-logger.js"
// -------------------------------------------------

let _url = null;
let _enabled = false;
let _queue = [];
let _sending = false;

/**
 * Initialize the remote logger
 * @param {string} url - The remote log server URL (e.g. "http://192.168.1.100:9999/log")
 */
export function initRemoteLogger(url) {
    if (!url) return;
    _url = url;
    _enabled = true;
    console.log(`[RemoteLogger] Initialized → ${url}`);
}

/**
 * Send a log message to the remote server
 * @param {string} message - Log message
 * @param {"log"|"warn"|"error"} [level="log"] - Log level
 */
export function remoteLog(message, level = "log") {
    if (!_enabled) return;
    _enqueue({ type: "log", level, message });
}

/**
 * Send a performance snapshot to the remote server
 * @param {Object} perfData - Performance metrics object
 */
export function remotePerfSnapshot(perfData) {
    if (!_enabled) return;
    _enqueue({ type: "perf", payload: perfData });
}

// Internal: enqueue and flush
function _enqueue(data) {
    _queue.push(data);
    if (!_sending) _flush();
}

async function _flush() {
    if (_queue.length === 0) {
        _sending = false;
        return;
    }
    _sending = true;
    const item = _queue.shift();
    try {
        // Fire and forget with a timeout to avoid blocking game
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        await fetch(_url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
            signal: controller.signal,
        });
        clearTimeout(timeoutId);
    } catch (e) {
        // Silently fail - don't let logging break the game
    }
    // Process next item (with a small delay to avoid flooding)
    setTimeout(() => _flush(), 16);
}
