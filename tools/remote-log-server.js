// -------------------------------------------------
// Remote Log Server - Run on desktop to receive logs from mobile
// Usage: node tools/remote-log-server.js
// -------------------------------------------------

import http from "http";
import os from "os";

const PORT = 9999;

// Get local IP addresses for easy mobile connection
function getLocalIPs() {
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === "IPv4" && !iface.internal) {
                ips.push({ name, address: iface.address });
            }
        }
    }
    return ips;
}

const server = http.createServer((req, res) => {
    // CORS headers so mobile browser can POST
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.method === "POST" && req.url === "/log") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
            try {
                const data = JSON.parse(body);
                const timestamp = new Date().toLocaleTimeString();

                if (data.type === "perf") {
                    // Performance snapshot - format nicely
                    const p = data.payload;
                    console.log(`\n[${timestamp}] ── PERF SNAPSHOT ──────────────────────`);
                    console.log(`  FPS:          ${p.fps}`);
                    console.log(`  Frame time:   ${p.frameTime?.toFixed(1)}ms`);
                    console.log(`  Update (CPU): ${p.updateTime?.toFixed(2)}ms`);
                    console.log(`  Render (est): ${p.renderTime?.toFixed(2)}ms`);
                    console.log(`  Draw calls:   ${p.drawCalls}`);
                    console.log(`  Game objects: ${p.gameObjectCount}`);
                    console.log(`  Textures:     ${p.textureCount}`);
                    if (p.subsystems) {
                        console.log(`  ── Subsystem breakdown ──`);
                        for (const [name, ms] of Object.entries(p.subsystems)) {
                            const bar = "█".repeat(Math.round(ms * 10));
                            console.log(`    ${name.padEnd(22)} ${ms.toFixed(2)}ms ${bar}`);
                        }
                    }
                    console.log(`  ────────────────────────────────────────`);
                } else {
                    // Generic log
                    const level = (data.level || "LOG").toUpperCase();
                    const color =
                        level === "ERROR" ? "\x1b[31m" : level === "WARN" ? "\x1b[33m" : "\x1b[36m";
                    console.log(`${color}[${timestamp}] [${level}]\x1b[0m`, data.message || data.payload || body);
                }
            } catch (e) {
                console.log(`[${new Date().toLocaleTimeString()}] RAW:`, body);
            }
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end('{"ok":true}');
        });
        return;
    }

    // Health check
    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("Remote log server is running");
        return;
    }

    res.writeHead(404);
    res.end();
});

server.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🖥️  Remote Log Server running on port ${PORT}`);
    console.log(`\nConnect from your mobile device using one of these URLs:`);
    const ips = getLocalIPs();
    for (const { name, address } of ips) {
        console.log(`  http://${address}:${PORT}  (${name})`);
    }
    console.log(`\nSet this in your game config:`);
    console.log(`  remoteLogUrl: "http://<YOUR_IP>:${PORT}/log"`);
    console.log(`\nWaiting for logs...\n`);
});
