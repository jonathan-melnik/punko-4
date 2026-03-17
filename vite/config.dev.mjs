import { defineConfig } from "vite";
import fs from "fs";
import path from "path";

// Load environment variables from .env file if it exists
// Only set if not already defined (command-line env takes precedence)
try {
    const envFile = path.join(process.cwd(), ".env");
    if (fs.existsSync(envFile)) {
        const envContent = fs.readFileSync(envFile, "utf8");
        envContent.split("\n").forEach(line => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith("#")) {
                const [key, ...valueParts] = trimmed.split("=");
                if (key && valueParts.length > 0) {
                    const keyTrimmed = key.trim();
                    // Only set if not already defined
                    if (process.env[keyTrimmed] === undefined) {
                        process.env[keyTrimmed] = valueParts.join("=").trim();
                    }
                }
            }
        });
    }
} catch (e) {
    console.warn("Could not load .env file:", e.message);
}

// Get version from environment variable (empty string means use default defaultConfig)
const VERSION = process.env.VERSION || "";

export default defineConfig({
    base: "./",
    define: {
        // Inject VERSION as a string at build time for game-config.js
        __VERSION__: JSON.stringify(VERSION),
        // Explicit production flag for runtime config guards.
        __IS_PRODUCTION_BUILD__: "false",
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    phaser: ["phaser"],
                },
            },
        },
    },
    server: {
        port: 8080,
        host: true, // Allows access from other devices on the network
    },
});
