import { promises as fs } from "fs";
import fsSync from "fs";
import path from "path";
import pako from "pako";

// Load environment variables from .env file if it exists
// Only set if not already defined (command-line env takes precedence)
try {
    const envFile = path.join(process.cwd(), ".env");
    if (fsSync.existsSync(envFile)) {
        const envContent = fsSync.readFileSync(envFile, "utf8");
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
// Get version from environment variable (empty string means use default)
const VERSION = process.env.VERSION || "";
const flatVersionDist = process.env.FLAT_VERSION_DIST === "1";
// Target ad platform (e.g. "applovin", "google", "unity")
const AD_PLATFORM = (process.env.AD_PLATFORM || "").toLowerCase();
const platformDir = ["applovin", "google", "unity"].includes(AD_PLATFORM) ? AD_PLATFORM : "";
const isGoogleBuild = AD_PLATFORM === "google";
const isUnityBuild = AD_PLATFORM === "unity";
const UNITY_ANDROID_URL =
    process.env.UNITY_PLAY_URL || process.env.GOOGLE_PLAY_URL || "https://play.google.com/store/apps/details?id=com.Agonalea.Punko.io";
const UNITY_IOS_URL =
    process.env.UNITY_IOS_URL || process.env.APPLE_APP_STORE_URL || "https://apps.apple.com/us/app/punko-tower-defense/id6463813666";
// Determine output directory - keep existing default path when no platform is set,
// and isolate platform builds so both artifacts can coexist.
const getDistDir = () => {
    if (VERSION) {
        if (flatVersionDist) {
            return platformDir ? path.join("./dist", "versions", VERSION, platformDir) : path.join("./dist", "versions", VERSION);
        }
        return platformDir ? path.join("./dist", SKIN, "versions", VERSION, platformDir) : path.join("./dist", SKIN, "versions", VERSION);
    }
    return platformDir ? path.join("./dist", SKIN, platformDir) : path.join("./dist", SKIN);
};

class PackerService {
    constructor() {}

    /**
     * Compresses the file with pako, encodes as base64, and generates HTML with loader logic.
     * @returns {Promise<{fileName: string, html: string}>}
     */
    async pack() {
        const distDir = getDistDir();
        const htmlPath = path.join(distDir, "index.html");
        const filePath = path.resolve(process.cwd(), htmlPath);
        const originalName = path.basename(filePath).replace(/\.html?$/i, "");
        const fileContent = await fs.readFile(filePath, "utf-8");

        const pakoMinPath = path.resolve(process.cwd(), "tools/pako_inflate.min.js");
        const pakoMin = await fs.readFile(pakoMinPath, "utf-8");

        const compressed = pako.deflate(fileContent);

        const base64 = this._arrayBufferToBase64(compressed);
        const googleHeadTags = isGoogleBuild
            ? '<script type="text/javascript" src="https://tpc.googlesyndication.com/pagead/gadgets/html5/api/exitapi.js"></script><meta name="ad.orientation" content="portrait,landscape" />'
            : "";
        const googleExitMarker = isGoogleBuild
            ? "function __googleExitApiValidatorMarker(){try{ExitApi.exit();}catch(e){}}"
            : "";
        const unityValidatorMarker = isUnityBuild
            ? `function __unityMraidValidatorMarker(){var __unityAndroidStoreUrl="${UNITY_ANDROID_URL}";var __unityIosStoreUrl="${UNITY_IOS_URL}";try{mraid.open(__unityAndroidStoreUrl);}catch(e){}try{mraid.open(__unityIosStoreUrl);}catch(e){}}`
            : "";

        const loaderHtml =
            "<!DOCTYPE html>" +
            '<html><head><meta charset="utf-8">' +
            googleHeadTags +
            "<title>" +
            originalName +
            " (Packed)</title></head><body>" +
            "<script>" +
            pakoMin +
            "</script>" +
            "<script>" +
            googleExitMarker +
            unityValidatorMarker +
            "// Loader logic\n" +
            'const b64 = "' +
            base64 +
            '";\n' +
            "function b64ToUint8Array(b64) {\n" +
            "  const bin = atob(b64);\n" +
            "  const arr = new Uint8Array(bin.length);\n" +
            "  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);\n" +
            "  return arr;\n" +
            "}\n" +
            "(function() {\n" +
            "  const compressed = b64ToUint8Array(b64);\n" +
            "  const html = window.pako.inflate(compressed, { to: 'string' });\n" +
            "  document.open();\n" +
            "  document.write(html);\n" +
            "  document.close();\n" +
            "})();\n" +
            "</script></body></html>";
        return {
            fileName: `${originalName}.html`,
            html: loaderHtml,
        };
    }

    _arrayBufferToBase64(buffer) {
        let binary = "";
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }
}

async function main() {
    try {
        const distDir = getDistDir();
        const packer = new PackerService();
        const result = await packer.pack();

        // Write the output file
        const fullPath = path.join(distDir, result.fileName);
        await fs.writeFile(fullPath, result.html);
        console.log(`Packed file created: ${fullPath}`);
    } catch (error) {
        console.error("Error:", error.message);
        process.exit(1);
    }
}

main();
