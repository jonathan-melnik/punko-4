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

// Get current skin from environment variable, default to "graveyard"
const SKIN = process.env.SKIN || "graveyard";
// Get version from environment variable (empty string means use default defaultConfig)
const VERSION = process.env.VERSION || "";
// Determine output directory - use versions subfolder when VERSION is set
const outDir = VERSION ? `dist/${SKIN}/versions/${VERSION}` : `dist/${SKIN}`;

const phasermsg = () => {
    return {
        name: "phasermsg",
        buildStart() {
            process.stdout.write(`Building for production...\n`);
        },
        buildEnd() {
            const line = "---------------------------------------------------------";
            const msg = `❤️❤️❤️ Tell us about your game! - tg:@phaser_community ❤️❤️❤️`;
            process.stdout.write(`${line}\n${msg}\n${line}\n`);

            process.stdout.write(`Merging for production...\n`);
        },
    };
};

export default defineConfig({
    base: "./",
    logLevel: "warn",
    define: {
        // Inject VERSION as a string at build time for game-config.js
        __VERSION__: JSON.stringify(VERSION),
        // Explicit production flag for runtime config guards.
        __IS_PRODUCTION_BUILD__: "true",
    },
    build: {
        outDir,
        chunkSizeWarningLimit: 50000,
        rollupOptions: {
            output: {
                inlineDynamicImports: true, // Объединяет динамические импорты в один файл
                entryFileNames: "bundle.min.js", // Имя выходного файла
            },
        },
        minify: "terser",
        terserOptions: {
            compress: {
                passes: 2,
            },
            mangle: true,
            format: {
                comments: false,
            },
        },
    },
    server: {
        port: 8080,
    },
    plugins: [phasermsg()],
});
