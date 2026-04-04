import { execSync } from "child_process";
import { versionConfigMap } from "../src/config/versions-config.js";

const versions = Object.keys(versionConfigMap);

if (versions.length === 0) {
    console.error("No version configs found in versionConfigMap. Nothing to build.");
    process.exit(1);
}

// Get current skin from environment variable, default to "graveyard"
const SKIN = process.env.SKIN || "graveyard";

console.log(`Building all versions for skin: ${SKIN}`);
console.log(`Found ${versions.length} versions: ${versions.join(", ")}`);
console.log("Building all versions for targets: applovin + google + unity...\n");

// Build each version
for (const version of versions) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`Building version: ${version} (skin: ${SKIN}, target: applovin)`);
    console.log("=".repeat(60));

    try {
        // Build AppLovin target in its own folder
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN, VERSION: version, AD_PLATFORM: "applovin", FLAT_VERSION_DIST: "1" },
                stdio: "inherit",
                cwd: process.cwd(),
            }
        );
        console.log(`Successfully built version: ${version} (target: applovin)`);

        console.log(`\n${"-".repeat(60)}`);
        console.log(`Building version: ${version} (skin: ${SKIN}, target: google)`);
        console.log("-".repeat(60));

        // Build google target (injects exitapi.js + ad.orientation meta)
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN, VERSION: version, AD_PLATFORM: "google", FLAT_VERSION_DIST: "1" },
                stdio: "inherit",
                cwd: process.cwd(),
            }
        );
        console.log(`Successfully built version: ${version} (target: google)`);

        console.log(`\n${"-".repeat(60)}`);
        console.log(`Building version: ${version} (skin: ${SKIN}, target: unity)`);
        console.log("-".repeat(60));

        // Build unity target
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN, VERSION: version, AD_PLATFORM: "unity", FLAT_VERSION_DIST: "1" },
                stdio: "inherit",
                cwd: process.cwd(),
            }
        );
        console.log(`Successfully built version: ${version} (target: unity)`);
    } catch (error) {
        console.error(`Failed to build version: ${version}`);
        console.error(error.message);
        process.exit(1);
    }
}

console.log(`\n${"=".repeat(60)}`);
console.log(`All versions built successfully!`);
console.log(`AppLovin output directories: ${versions.map(v => `dist/versions/${v}/applovin`).join(", ")}`);
console.log(`Google output directories: ${versions.map(v => `dist/versions/${v}/google`).join(", ")}`);
console.log(`Unity output directories: ${versions.map(v => `dist/versions/${v}/unity`).join(", ")}`);
console.log("=".repeat(60));
