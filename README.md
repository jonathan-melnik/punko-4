[![made-with-phaser](https://badgen.net/badge/Made%20with/PHASER/purple)](https://phaser.io)

# Phaser + Vite Template in a Single HTML5 File

A project template for **Phaser 4** using **Vite** and **Spine 4.2** to bundle the entire game into a single **HTML5** file (suitable for playable ads and offline use).

## Versions

- [Phaser 4.0.0-rc.4](https://github.com/phaserjs)
- [Vite 6.3.1](https://github.com/vitejs/vite)
- [Spine 4.2.82](https://github.com/EsotericSoftware/spine-runtimes)

## Requirements

[Node.js](https://nodejs.org) is required to install dependencies and run scripts via `npm`.

## Available Commands

| Command | Description |
| --- | --- |
| `npm install` | Install project dependencies |
| `npm run dev` | Start the development server (default: http://localhost:8080) |
| `npm run build` | Production build: single `index.html` in `dist` (with optional packer) |
| `npm run assets` | Regenerate `src/assets-base64.js` from the `assets` folder |
| `npm run build:all` | Build all skins (one build per subfolder under `assets`, excluding `common` and `fonts`) |
| `npm run build:all-versions` | Build all versions for the current skin (see Build variants) |
| `npm run dist:index` | Generate `dist/index.html` with links to built version folders |
| `npm run serve:dist` | Generate dist index and serve `dist` at http://localhost:5000 |

## Writing Code

1. Run `npm install`, then `npm run dev`.
2. Edit files in `src`; Vite will recompile and reload the browser.
3. To refresh base64 assets without restarting dev, run `npm run assets`.

The dev server runs at **http://localhost:8080**. See the Vite docs to change the port or add SSL.

## Project Structure

| Path | Description |
| --- | --- |
| `index.html` | Root HTML; loads the game via `src/init.js`. |
| `assets` | Game assets (sprites, audio, etc.). Referenced at runtime via the global `asset()` function. |
| `src/init.js` | Application entry: loads and starts the game. |
| `src/game/main.js` | Game entry: Phaser config, `window.assets` / `window.asset`, launches the game. |
| `src/game/scenes` | Phaser scenes (e.g. main game scene). |
| `src/SpineBase64Plugin.js` | Phaser plugin for loading Spine from base64 (`*.json`, `*.atlas`). |
| `src/TexturePackerAtlas64Plugin.js` | Phaser plugin for loading TexturePacker atlases from base64. |
| `vite/config.dev.mjs` | Vite config for development. |
| `vite/config.prod.mjs` | Vite config for production build. |
| `tools/generate-assets-base64.js` | Generates `src/assets-base64.js`. Run by `npm run dev`, `npm run build`, or `npm run assets`. |
| `tools/inline-bundle.js` | Inlines the built JS into `index.html`. Run during `npm run build`. |
| `tools/packer.js` | Compresses the built HTML with pako; embeds decompressor. Run during `npm run build`. |
| `tools/pako_inflate.min.js` | Minified pako inflate; embedded in packed output for decompression. Used by `tools/packer.js`. |

## Embedded Assets (Base64)

Assets are converted to base64 when you run `npm run dev`, `npm run build`, or `npm run assets`. Output is written to `src/assets-base64.js`, which is imported from `src/game/main.js`.

Use the global `asset(path)` for full data-URI strings, or the global `assets` object for metadata:

**Full data URI (e.g. for loaders):**

```js
const playerSprite = asset("sprite/player.png");
```

**Metadata (MIME, raw base64):**

```js
const mimeType = assets["sprite/player.png"].mime;
const rawData  = assets["sprite/player.png"].data;
```

Paths are relative to the `assets` folder (omit the `assets/` prefix). Example: file `assets/sprite/player.png` → key `"sprite/player.png"`.

## Loading Static Assets

1. Put files under the `assets` directory.
2. Run `npm run dev` or `npm run assets` so `assets-base64.js` is up to date.
3. In your scene `preload()`:

```js
preload() {
  this.load.image("logo", asset("logo.png"));
  this.load.image("background", asset("default/bg.png"));
}
```

## Working with Spine Assets

Spine assets are loaded from base64 via the Spine plugin.

**JSON skeleton:**

```js
this.load.spineJson64("skeleton-data", "spine/skeleton.json");
```

**Atlas:**

```js
this.load.spineAtlas64("skeleton-atlas", "spine/skeleton.atlas", false);
```

## Build Variants

Builds can be scoped by **skin** and **version** using environment variables:

- **`SKIN`** – Subfolder under `assets` to use (e.g. `graveyard`, `forest`). Default: `graveyard`.
- **`VERSION`** – Optional version id; output is written to `dist/<SKIN>/versions/<VERSION>/` when set.

Examples:

```bash
SKIN=forest npm run build
SKIN=graveyard VERSION=201 npm run build
npm run build:all          # build every skin
npm run build:all-versions # build every version for current SKIN
```

Version ids are defined in `src/config/enums.js` (`versionIds`).

## Production Deployment

After `npm run build`, the game is in a single `index.html` under `dist` (or under `dist/<SKIN>` / `dist/<SKIN>/versions/<VERSION>` when using `SKIN`/`VERSION`).

Upload the contents of the relevant `dist` folder to your web server. The built `index.html` can also be opened locally without a server.
