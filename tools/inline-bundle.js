import fs from 'fs';
import path from 'path';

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
// Get version from environment variable (empty string means use default)
const VERSION = process.env.VERSION || '';
const flatVersionDist = process.env.FLAT_VERSION_DIST === '1';
// Target ad platform (e.g. "applovin", "google", "unity")
const AD_PLATFORM = (process.env.AD_PLATFORM || '').toLowerCase();
const platformDir = ['applovin', 'google', 'unity'].includes(AD_PLATFORM) ? AD_PLATFORM : '';
// Determine output directory - keep existing default path when no platform is set,
// and isolate platform builds so artifacts can coexist.
const distDir = VERSION
    ? (flatVersionDist
        ? (platformDir ? path.join('./dist', 'versions', VERSION, platformDir) : path.join('./dist', 'versions', VERSION))
        : (platformDir ? path.join('./dist', SKIN, 'versions', VERSION, platformDir) : path.join('./dist', SKIN, 'versions', VERSION)))
    : (platformDir ? path.join('./dist', SKIN, platformDir) : path.join('./dist', SKIN));
const htmlPath = path.join(distDir, 'index.html');
const jsPath = path.join(distDir, 'bundle.min.js');
const assetsPath = path.join(distDir, 'assets');

// 1. Читаем файлы
const html = fs.readFileSync(htmlPath, 'utf8');
const js = fs.readFileSync(jsPath, 'utf8');


// 2. Заменяем
const inlined = html.replace(
    /<script type="module" crossorigin src="\.\/bundle\.min\.js"><\/script>/,
    `<script type="module" crossorigin>\n${js}<\/script>`
);

// 3. Записываем
fs.writeFileSync(htmlPath, inlined, 'utf8');

// 4. Удаляем bundle.min.js
if (fs.existsSync(jsPath)) {
    fs.unlinkSync(jsPath);
}

// 5. Удаляем assets
if (fs.existsSync(assetsPath)) {
    fs.rmSync(assetsPath, { recursive: true, force: true });
}

process.stdout.write(`✨ Done!✨\n`);