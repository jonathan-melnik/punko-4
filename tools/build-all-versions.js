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
console.log("Building all versions for targets: standard + google...\n");

// Build each version
for (const version of versions) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`Building version: ${version} (skin: ${SKIN}, target: standard)`);
    console.log("=".repeat(60));

    try {
        // Build standard target (Unity/AppLovin/etc)
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN, VERSION: version, FLAT_VERSION_DIST: "1" },
                stdio: "inherit",
                cwd: process.cwd(),
            }
        );
        console.log(`Successfully built version: ${version} (target: standard)`);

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
    } catch (error) {
        console.error(`Failed to build version: ${version}`);
        console.error(error.message);
        process.exit(1);
    }
}

console.log(`\n${"=".repeat(60)}`);
console.log(`All versions built successfully!`);
console.log(`Standard output directories: ${versions.map(v => `dist/versions/${v}`).join(", ")}`);
console.log(`Google output directories: ${versions.map(v => `dist/versions/${v}/google`).join(", ")}`);
console.log("=".repeat(60));
