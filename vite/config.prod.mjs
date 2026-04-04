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
const flatVersionDist = process.env.FLAT_VERSION_DIST === "1";
// Target ad platform (e.g. "applovin", "google", "unity")
const AD_PLATFORM = (process.env.AD_PLATFORM || "").toLowerCase();
const platformDir = ["applovin", "google", "unity"].includes(AD_PLATFORM) ? AD_PLATFORM : "";
const isGoogleBuild = AD_PLATFORM === "google";
// Determine output directory - keep existing default path when no platform is set,
// and isolate platform builds so artifacts can be generated in one run.
const outDir = (() => {
    if (VERSION) {
        if (flatVersionDist) {
            return platformDir ? `dist/versions/${VERSION}/${platformDir}` : `dist/versions/${VERSION}`;
        }
        return platformDir ? `dist/${SKIN}/versions/${VERSION}/${platformDir}` : `dist/${SKIN}/versions/${VERSION}`;
    }
    return platformDir ? `dist/${SKIN}/${platformDir}` : `dist/${SKIN}`;
})();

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

const googlePlayableHtml = () => {
    return {
        name: "google-playable-html",
        transformIndexHtml(html) {
            if (!isGoogleBuild) {
                return html;
            }

            const exitApiScript = '<script type="text/javascript" src="https://tpc.googlesyndication.com/pagead/gadgets/html5/api/exitapi.js"></script>';
            const orientationMeta = '<meta name="ad.orientation" content="portrait,landscape" />';

            if (html.includes("tpc.googlesyndication.com/pagead/gadgets/html5/api/exitapi.js")) {
                return html;
            }

            return html.replace(
                "</head>",
                `        ${exitApiScript}
        ${orientationMeta}
    </head>`
            );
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
    plugins: [googlePlayableHtml(), phasermsg()],
});
