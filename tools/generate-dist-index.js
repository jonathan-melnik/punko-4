import fs from "fs";
import path from "path";

const DIST = path.join(process.cwd(), "dist");
const GRAVEYARD_VERSIONS = path.join(DIST, "graveyard", "versions");

let versionDirs = [];
if (fs.existsSync(GRAVEYARD_VERSIONS)) {
    versionDirs = fs.readdirSync(GRAVEYARD_VERSIONS).sort();
}

const versionLinks = versionDirs.map(v => `        <a href="graveyard/versions/${v}/">${v}</a>`).join("\n");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Punko – Test versions</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0;
            padding: 2rem;
            min-height: 100vh;
            background: #1a1a2e;
            color: #eee;
        }
        h1 { margin-top: 0; font-size: 1.5rem; }
        .section { margin-bottom: 1.5rem; }
        .section h2 {
            font-size: 0.85rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #888;
            margin-bottom: 0.5rem;
        }
        a {
            display: block;
            padding: 0.6rem 0.9rem;
            margin-bottom: 0.35rem;
            background: #2d2d44;
            color: #7dd3fc;
            text-decoration: none;
            border-radius: 6px;
            max-width: 20rem;
        }
        a:hover { background: #3d3d5c; color: #bae6fd; }
    </style>
</head>
<body>
    <h1>Punko – Graveyard versions</h1>
    <p>Pick a version to test on device.</p>

    <div class="section">
        <h2>Default</h2>
        <a href="graveyard/">Graveyard (default)</a>
    </div>

    <div class="section">
        <h2>Version builds</h2>
${versionLinks || "        <p>No version folders found. Run build:all-versions first.</p>"}
    </div>
</body>
</html>
`;

if (!fs.existsSync(DIST)) {
    fs.mkdirSync(DIST, { recursive: true });
}

fs.writeFileSync(path.join(DIST, "index.html"), html, "utf8");
console.log("Generated dist/index.html with links to graveyard versions.");
