import { execSync } from "child_process";
import { versionIds } from "../src/config/enums.js";

const versions = Object.values(versionIds);

// Get current skin from environment variable, default to "graveyard"
const SKIN = process.env.SKIN || "graveyard";

console.log(`Building all versions for skin: ${SKIN}`);
console.log(`Found ${versions.length} versions: ${versions.join(", ")}`);
console.log("Building all versions...\n");

// Build each version
for (const version of versions) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`Building version: ${version} (skin: ${SKIN})`);
    console.log("=".repeat(60));

    try {
        // Set VERSION environment variable and run build
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN, VERSION: version },
                stdio: "inherit",
                cwd: process.cwd(),
            }
        );
        console.log(`Successfully built version: ${version}`);
    } catch (error) {
        console.error(`Failed to build version: ${version}`);
        console.error(error.message);
        process.exit(1);
    }
}

console.log(`\n${"=".repeat(60)}`);
console.log(`All versions built successfully!`);
console.log(`Output directories: ${versions.map(v => `dist/${SKIN}/versions/${v}`).join(", ")}`);
console.log("=".repeat(60));
