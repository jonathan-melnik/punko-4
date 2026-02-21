// -------------------------------------------------
// Enemy Placement Editor - Place/move/delete initial enemies, save compact JSON
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { loadEnemySpawnConfigFromAssets } from "../enemies/EnemySpawner.js";

const ENEMY_TYPES = ["M", "F", "B", "b", "Boss"];
const MARKER_RADIUS = 18;
const HIT_RADIUS_SQ = 24 * 24;
const UI_STRIP_TOP_Y = 700; // design Y below which UI strip sits; don't place here

export class EnemyPlacementEditor {
    constructor(scene) {
        this.scene = scene;
        this.placed = [];
        this.selectedEnemyType = "M";
        this.selectedIndex = -1;
        this.dragging = false;
        this.markers = [];
        this.uiContainer = null;
        this.typeButtons = [];
        this.saveButton = null;
        this.deleteButton = null;
    }

    /**
     * Start the editor: load config from embedded assets, draw markers, create UI.
     */
    start() {
        this.loadConfig();
        this.refreshMarkers();
        this.createUI();
    }

    /**
     * Parse compact config (object by type -> arrays of [x,y]) into flat list.
     * @param {Object} obj
     */
    static compactToPlaced(obj) {
        const placed = [];
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) return placed;
        for (const [enemyType, positions] of Object.entries(obj)) {
            if (!Array.isArray(positions)) continue;
            for (const pos of positions) {
                if (Array.isArray(pos) && pos.length >= 2) {
                    placed.push({ enemyType, x: pos[0], y: pos[1] });
                }
            }
        }
        return placed;
    }

    /**
     * Convert flat list to compact object (by type, arrays of [x,y]).
     */
    placedToCompact() {
        const obj = {};
        for (const { enemyType, x, y } of this.placed) {
            if (!obj[enemyType]) obj[enemyType] = [];
            obj[enemyType].push([x, y]);
        }
        return obj;
    }

    loadConfig() {
        const data = loadEnemySpawnConfigFromAssets();
        this.placed = EnemyPlacementEditor.compactToPlaced(data);
    }

    saveConfig() {
        const compact = this.placedToCompact();
        const json = JSON.stringify(compact, null, 2);
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "enemy-spawn-config.json";
        a.click();
        URL.revokeObjectURL(url);
    }

    addPlacement(x, y) {
        this.placed.push({ enemyType: this.selectedEnemyType, x, y });
        this.refreshMarkers();
    }

    removePlacement(index) {
        if (index < 0 || index >= this.placed.length) return;
        this.placed.splice(index, 1);
        if (this.selectedIndex === index) this.selectedIndex = -1;
        else if (this.selectedIndex > index) this.selectedIndex--;
        this.refreshMarkers();
        this.updateDeleteButton();
    }

    setPosition(index, x, y) {
        if (index < 0 || index >= this.placed.length) return;
        this.placed[index].x = x;
        this.placed[index].y = y;
        const m = this.markers[index];
        if (m) {
            m.container.setPosition(x, y);
        }
    }

    refreshMarkers() {
        this.markers.forEach(m => {
            if (m.container) m.container.destroy();
        });
        this.markers = [];
        this.placed.forEach((entry, index) => {
            this.markers.push(this.createMarker(entry, index));
        });
    }

    createMarker(entry, index) {
        const container = this.scene.add.container(entry.x, entry.y);
        const g = this.scene.add.graphics();
        g.fillStyle(0x00aaff, 0.8);
        g.fillCircle(0, 0, MARKER_RADIUS);
        g.lineStyle(2, 0xffffff);
        g.strokeCircle(0, 0, MARKER_RADIUS);
        const label = this.scene.add.text(0, MARKER_RADIUS + 4, entry.enemyType, {
            fontSize: 14,
            color: "#ffffff",
        });
        label.setOrigin(0.5, 0);
        container.add(g);
        container.add(label);
        container.setDepth(1000);
        return { container, index };
    }

    createUI() {
        const designW = screenUtils.getDesignWidth();
        const designH = screenUtils.getDesignHeight();
        this.uiContainer = this.scene.add.container(0, 0);
        this.uiContainer.setDepth(2000);

        let x = 20;
        const y = designH - 50;
        const btnH = 28;
        const gap = 8;

        for (const type of ENEMY_TYPES) {
            const btn = this.scene.add.text(x, y, type, {
                fontSize: 18,
                color: this.selectedEnemyType === type ? "#00ff00" : "#cccccc",
                backgroundColor: "#333333",
            });
            btn.setInteractive({ useHandCursor: true });
            btn.on("pointerdown", () => {
                this.selectedEnemyType = type;
                this.typeButtons.forEach((b, i) => {
                    const color = ENEMY_TYPES[i] === type ? "#00ff00" : "#cccccc";
                    if (typeof b.setColor === "function") b.setColor(color);
                    else if (typeof b.setFill === "function") b.setFill(color);
                });
            });
            this.uiContainer.add(btn);
            this.typeButtons.push(btn);
            x += (typeof btn.width === "number" ? btn.width : 24) + gap;
        }

        this.saveButton = this.scene.add.text(x, y, "Save", {
            fontSize: 18,
            color: "#ffffff",
            backgroundColor: "#226622",
        });
        this.saveButton.setInteractive({ useHandCursor: true });
        this.saveButton.on("pointerdown", () => this.saveConfig());
        this.uiContainer.add(this.saveButton);
        x += (typeof this.saveButton.width === "number" ? this.saveButton.width : 40) + gap;

        this.deleteButton = this.scene.add.text(x, y, "Delete", {
            fontSize: 18,
            color: "#ffffff",
            backgroundColor: "#662222",
        });
        this.deleteButton.setInteractive({ useHandCursor: true });
        this.deleteButton.on("pointerdown", () => {
            if (this.selectedIndex >= 0) this.removePlacement(this.selectedIndex);
        });
        this.uiContainer.add(this.deleteButton);
        this.updateDeleteButton();
    }

    updateDeleteButton() {
        if (this.deleteButton) {
            this.deleteButton.setVisible(this.selectedIndex >= 0);
        }
    }

    _hitMarkerIndex(pointer) {
        const px = pointer.worldX ?? pointer.x;
        const py = pointer.worldY ?? pointer.y;
        for (let i = this.markers.length - 1; i >= 0; i--) {
            const m = this.markers[i];
            const entry = this.placed[i];
            if (!entry) continue;
            const dx = px - entry.x;
            const dy = py - entry.y;
            if (dx * dx + dy * dy <= HIT_RADIUS_SQ) return i;
        }
        return -1;
    }

    _isInUIStrip(pointer) {
        const designY = pointer.worldY ?? pointer.y;
        return designY >= UI_STRIP_TOP_Y;
    }

    handlePointerDown(pointer) {
        if (this._isInUIStrip(pointer)) return true; // let UI buttons handle
        const designX = pointer.worldX ?? pointer.x;
        const designY = pointer.worldY ?? pointer.y;
        const hit = this._hitMarkerIndex(pointer);
        if (hit >= 0) {
            this.selectedIndex = hit;
            this.dragging = true;
            this.updateDeleteButton();
            return true;
        }
        this.selectedIndex = -1;
        this.updateDeleteButton();
        this.addPlacement(designX, designY);
        return true;
    }

    handlePointerMove(pointer) {
        if (!this.dragging || this.selectedIndex < 0) return false;
        const designX = pointer.worldX ?? pointer.x;
        const designY = pointer.worldY ?? pointer.y;
        this.setPosition(this.selectedIndex, designX, designY);
        return true;
    }

    handlePointerUp() {
        if (this.dragging) {
            this.dragging = false;
            return true;
        }
        return false;
    }

    handleTap(pointer) {
        if (this._isInUIStrip(pointer)) return true;
        return this.handlePointerDown(pointer);
    }

    destroy() {
        this.markers.forEach(m => {
            if (m.container) m.container.destroy();
        });
        this.markers = [];
        if (this.uiContainer) this.uiContainer.destroy();
        this.uiContainer = null;
    }
}
