import fs from 'fs';
import path from 'path';
import mime from 'mime-types';

// Load environment variables from .env file if it exists
// Only set if not already defined (command-line env takes precedence)
try {
    const envFile = path.join(process.cwd(), '.env');
    if (fs.existsSync(envFile)) {
        const envContent = fs.readFileSync(envFile, 'utf8');
        envContent.split('\n').forEach(line => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('#')) {
                const [key, ...valueParts] = trimmed.split('=');
                if (key && valueParts.length > 0) {
                    const keyTrimmed = key.trim();
                    // Only set if not already defined
                    if (process.env[keyTrimmed] === undefined) {
                        process.env[keyTrimmed] = valueParts.join('=').trim();
                    }
                }
            }
        });
    }
} catch (e) {
    console.warn('Could not load .env file:', e.message);
}

// Get current skin from environment variable, default to "graveyard"
const SKIN = process.env.SKIN || 'graveyard';
console.log(`Generating assets for skin: ${SKIN}`);

const skinAssetsDir = path.join('./assets', SKIN);
const commonAssetsDir = './assets/common';
const outputFile = './src/assets-base64.js';

function walkDir(dir, fileList = [], baseDir = dir) {
    if (!fs.existsSync(dir)) {
        console.warn(`Directory does not exist: ${dir}`);
        return fileList;
    }
    const files = fs.readdirSync(dir);
    files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            walkDir(filePath, fileList, baseDir);
        } else {
            fileList.push(path.relative(baseDir, filePath));
        }
    });
    return fileList;
}

function encodeAssetsToBase64(skinDir, commonDir) {
    const assets = {};
    
    // Process skin-specific assets (with skin prefix)
    if (fs.existsSync(skinDir)) {
        const skinFiles = walkDir(skinDir, [], skinDir);
        skinFiles.forEach(relPath => {
            const absPath = path.join(skinDir, relPath);
            const mimeType = mime.lookup(absPath) || 'application/octet-stream';
            const data = fs.readFileSync(absPath).toString('base64');
            // Add skin prefix to the path
            const assetKey = `${SKIN}/${relPath.replace(/\\/g, '/')}`;
            assets[assetKey] = {
                mime: mimeType,
                data: data
            };
        });
        console.log(`Loaded ${skinFiles.length} assets from ${skinDir}`);
    } else {
        console.warn(`Skin assets directory not found: ${skinDir}`);
    }
    
    // Process common assets (with "common/" prefix)
    if (fs.existsSync(commonDir)) {
        const commonFiles = walkDir(commonDir, [], commonDir);
        commonFiles.forEach(relPath => {
            const absPath = path.join(commonDir, relPath);
            const mimeType = mime.lookup(absPath) || 'application/octet-stream';
            const data = fs.readFileSync(absPath).toString('base64');
            // Add "common/" prefix to the path
            const assetKey = `common/${relPath.replace(/\\/g, '/')}`;
            assets[assetKey] = {
                mime: mimeType,
                data: data
            };
        });
        console.log(`Loaded ${commonFiles.length} assets from ${commonDir}`);
    } else {
        console.warn(`Common assets directory not found: ${commonDir}`);
    }
    
    return assets;
}

function writeAssetsJS(assets, skin) {
    const jsContent =
        '// This file is auto-generated. Do not edit manually.\n' +
        `// Generated for skin: ${skin}\n` +
        `export const currentSkin = '${skin}';\n` +
        `export const assets = ` + JSON.stringify(assets, null, 2) + ';\n';
    fs.writeFileSync(outputFile, jsContent, 'utf8');
    console.log(`Generated ${outputFile} with ${Object.keys(assets).length} assets for skin: ${skin}`);
}

const assets = encodeAssetsToBase64(skinAssetsDir, commonAssetsDir);
writeAssetsJS(assets, SKIN); 