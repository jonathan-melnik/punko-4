import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Get all available skins from the assets directory
const assetsDir = './assets';
const skins = fs.readdirSync(assetsDir)
    .filter(item => {
        const itemPath = path.join(assetsDir, item);
        return fs.statSync(itemPath).isDirectory() && item !== 'common' && item !== 'fonts';
    })
    .sort();

if (skins.length === 0) {
    console.error('No skins found in assets directory');
    process.exit(1);
}

console.log(`Found ${skins.length} skins: ${skins.join(', ')}`);
console.log('Building all skins...\n');

// Build each skin
for (const skin of skins) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Building skin: ${skin}`);
    console.log('='.repeat(60));
    
    try {
        // Set SKIN environment variable and run build
        execSync(
            `node tools/generate-assets-base64.js && vite build --config vite/config.prod.mjs && node tools/inline-bundle.js && node tools/packer.js`,
            {
                env: { ...process.env, SKIN: skin },
                stdio: 'inherit',
                cwd: process.cwd()
            }
        );
        console.log(`✅ Successfully built skin: ${skin}`);
    } catch (error) {
        console.error(`❌ Failed to build skin: ${skin}`);
        console.error(error.message);
        process.exit(1);
    }
}

console.log(`\n${'='.repeat(60)}`);
console.log(`✅ All skins built successfully!`);
console.log(`Output directories: ${skins.map(s => `dist/${s}`).join(', ')}`);
console.log('='.repeat(60));

