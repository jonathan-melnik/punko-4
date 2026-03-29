import { BLOCKER_SHAPE_CATALOG, BlockerShapeId } from "../game/aim/blocker-shape-catalog.js";
import {
    expandBlockerCells,
    getRelativeCellsFingerprint,
    normalizeRelativeCells,
    toAbsoluteOccupiedCells,
} from "../game/aim/blocker-shapes.js";

const GRID_COLUMNS = 7;
const DEFAULT_CELL_SIZE = 28;
/** Last row index that has grid lines and gutter labels (row 12+ is empty canvas when scrolled). */
const MAX_GRID_ROW = 11;
/** Last row index used for camera clamp — can pan further to see empty space below the grid. */
const MAX_SCROLL_ROW = 12;
const GUTTER_WIDTH_PX = 72;
const PRIZE_OPTIONS = ["", "boosters", "jack", "razor"];
const PRIZE_SET = new Set(PRIZE_OPTIONS.filter(Boolean));

const app = document.getElementById("editor-app");
if (!app) {
    throw new Error("Missing #editor-app root");
}

app.innerHTML = `
    <div class="editor-shell">
        <aside class="panel panel-left">
            <h2>Shapes</h2>
            <p class="panel-subtitle">Drag a shape into the map.</p>
            <div id="shape-palette" class="shape-palette"></div>
        </aside>
        <main class="panel panel-center">
            <header class="map-toolbar">
                <button id="clear-map-btn" type="button">Clear Map</button>
                <label class="toggle">
                    <input id="overlap-toggle" type="checkbox" checked />
                    Prevent overlap
                </label>
                <span class="hint">Wheel/drag to scroll rows</span>
            </header>
            <section id="map-stage" class="map-stage">
                <div id="map-stage-inner" class="map-stage-inner">
                    <canvas id="row-gutter-canvas"></canvas>
                    <canvas id="map-canvas"></canvas>
                </div>
            </section>
            <footer class="status-row">
                <span id="map-stats"></span>
                <span id="status-message"></span>
            </footer>
        </main>
        <aside class="panel panel-right">
            <h2>Selected Block</h2>
            <div id="inspector-content" class="inspector-content"></div>
            <h2>Data</h2>
            <div class="data-actions">
                <button id="export-json-btn" type="button">Export JSON</button>
                <button id="copy-js-btn" type="button">Copy JS Constant</button>
                <button id="import-json-btn" type="button">Import JSON</button>
                <input id="import-json-input" type="file" accept=".json,application/json" hidden />
            </div>
        </aside>
    </div>
`;

const refs = {
    palette: document.getElementById("shape-palette"),
    mapStage: document.getElementById("map-stage"),
    mapStageInner: document.getElementById("map-stage-inner"),
    mapCanvas: document.getElementById("map-canvas"),
    gutterCanvas: document.getElementById("row-gutter-canvas"),
    inspector: document.getElementById("inspector-content"),
    status: document.getElementById("status-message"),
    stats: document.getElementById("map-stats"),
    overlapToggle: document.getElementById("overlap-toggle"),
    clearMapBtn: document.getElementById("clear-map-btn"),
    exportJsonBtn: document.getElementById("export-json-btn"),
    copyJsBtn: document.getElementById("copy-js-btn"),
    importJsonBtn: document.getElementById("import-json-btn"),
    importJsonInput: document.getElementById("import-json-input"),
};

const enumEntries = Object.entries(BlockerShapeId).filter(([, value]) => value !== BlockerShapeId.UNKNOWN);
const enumKeyByValue = new Map(enumEntries.map(([key, value]) => [value, key]));
const shapeById = new Map(BLOCKER_SHAPE_CATALOG.map(shape => [shape.id, shape]));

const state = {
    gridColumns: GRID_COLUMNS,
    cellSize: DEFAULT_CELL_SIZE,
    mapHeight: 0,
    cameraRowOffset: 0,
    placements: [],
    selectedPlacementId: null,
    preventOverlaps: true,
    nextPlacementId: 1,
    hoverCell: null,
    dragState: null,
    statusMessage: "Ready",
};

function cloneCells(cells) {
    return cells.map(([dc, dr]) => [Number(dc), Number(dr)]);
}

function setStatus(message) {
    state.statusMessage = message;
    refs.status.textContent = message;
}

function createPlacement({ shapeId, col, row, cells, health = 1, prize = "" }) {
    const normalized = normalizeRelativeCells(cells);
    return {
        id: `p${state.nextPlacementId++}`,
        shapeId: shapeId || "",
        col: Math.floor(Number(col) || 0),
        row: Math.floor(Number(row) || 0),
        cells: normalized,
        health: Math.max(1, Math.floor(Number(health) || 1)),
        prize: PRIZE_SET.has(prize) ? prize : "",
    };
}

function getPlacementById(id) {
    return state.placements.find(item => item.id === id) || null;
}

function getAbsoluteCellsForPlacement(placement) {
    return toAbsoluteOccupiedCells(placement.col, placement.row, placement.cells);
}

function hashColor(input) {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
        hash = ((hash << 5) - hash) + input.charCodeAt(i);
        hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue} 72% 52%)`;
}

function getPlacementAtCell(col, row) {
    for (let i = state.placements.length - 1; i >= 0; i--) {
        const placement = state.placements[i];
        const match = getAbsoluteCellsForPlacement(placement).some(cell => cell.col === col && cell.row === row);
        if (match) return placement;
    }
    return null;
}

function getGhostPlacement() {
    if (!state.dragState) return null;
    if (state.dragState.type === "palette") {
        const hover = state.hoverCell;
        if (!hover) return null;
        return {
            shapeId: state.dragState.shapeId,
            col: hover.col,
            row: hover.row,
            cells: state.dragState.cells,
            health: 1,
            prize: "",
        };
    }
    if (state.dragState.type === "move" && state.dragState.preview) {
        return state.dragState.preview;
    }
    return null;
}

function getPlacementValidation(placement, { ignorePlacementId = null } = {}) {
    const absolute = getAbsoluteCellsForPlacement(placement);
    for (const cell of absolute) {
        if (!Number.isInteger(cell.col) || !Number.isInteger(cell.row)) {
            return { valid: false, reason: "Placement coordinates must be whole numbers." };
        }
        if (cell.col < 0 || cell.col >= state.gridColumns) {
            return { valid: false, reason: `Cell out of map bounds. Columns must stay in 0..${state.gridColumns - 1}.` };
        }
    }
    if (!state.preventOverlaps) {
        return { valid: true, reason: "" };
    }
    const occupied = new Map();
    for (const existing of state.placements) {
        if (ignorePlacementId && existing.id === ignorePlacementId) continue;
        for (const cell of getAbsoluteCellsForPlacement(existing)) {
            occupied.set(`${cell.col},${cell.row}`, existing.id);
        }
    }
    for (const cell of absolute) {
        if (occupied.has(`${cell.col},${cell.row}`)) {
            return { valid: false, reason: "Placement overlaps an existing block." };
        }
    }
    return { valid: true, reason: "" };
}

function getCanvasCoordinates(event, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        inside: event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom,
    };
}

function getCellAtCanvasPoint(x, y) {
    const col = Math.floor(x / state.cellSize);
    const row = Math.floor(state.cameraRowOffset + (y / state.cellSize));
    if (col < 0 || col >= state.gridColumns) return null;
    return { col, row };
}

function clampCameraRowOffset(value) {
    const safeValue = Number(value) || 0;
    const cell = Math.max(1, state.cellSize);
    const viewportRows = state.mapHeight > 0 ? (state.mapHeight / cell) : 30;
    const maxOffset = (MAX_SCROLL_ROW + 1) - viewportRows;
    return Math.min(maxOffset, safeValue);
}

function resizeCanvases() {
    const dpr = window.devicePixelRatio || 1;
    const stageRect = refs.mapStage?.getBoundingClientRect();
    const mapWidth = Math.max(1, Math.round(state.cellSize * state.gridColumns));
    const mapHeight = Math.max(1, stageRect?.height ?? 600);
    state.mapHeight = mapHeight;
    const innerWidth = GUTTER_WIDTH_PX + mapWidth;

    if (refs.mapStageInner) {
        refs.mapStageInner.style.width = `${innerWidth}px`;
    }

    refs.gutterCanvas.style.width = `${GUTTER_WIDTH_PX}px`;
    refs.gutterCanvas.style.height = `${mapHeight}px`;
    refs.gutterCanvas.width = Math.floor(GUTTER_WIDTH_PX * dpr);
    refs.gutterCanvas.height = Math.floor(mapHeight * dpr);

    refs.mapCanvas.style.width = `${mapWidth}px`;
    refs.mapCanvas.style.height = `${mapHeight}px`;
    refs.mapCanvas.width = Math.floor(mapWidth * dpr);
    refs.mapCanvas.height = Math.floor(mapHeight * dpr);
    state.cameraRowOffset = clampCameraRowOffset(state.cameraRowOffset);
}

function renderPalette() {
    const activeShapeId = state.dragState?.shapeId ?? "";
    refs.palette.innerHTML = "";
    for (const shape of BLOCKER_SHAPE_CATALOG) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "shape-item";
        if (shape.id === activeShapeId) {
            item.classList.add("is-active");
        }
        item.dataset.shapeId = shape.id;
        item.innerHTML = `
            <span class="shape-item-title">${shape.id}</span>
            <span class="shape-mini-grid">${renderShapeMiniGrid(shape.cells)}</span>
        `;
        item.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            startPaletteDrag(shape.id, event);
        });
        refs.palette.appendChild(item);
    }
}

function renderShapeMiniGrid(cells) {
    const normalized = normalizeRelativeCells(cells);
    const maxCol = Math.max(...normalized.map(([dc]) => dc));
    const maxRow = Math.max(...normalized.map(([, dr]) => dr));
    const cols = Math.max(1, maxCol + 1);
    const rows = Math.max(1, maxRow + 1);
    const grid = new Array(rows).fill(null).map(() => new Array(cols).fill(""));
    for (const [dc, dr] of normalized) {
        grid[dr][dc] = "x";
    }
    const html = [];
    for (let r = 0; r < rows; r++) {
        html.push("<span class=\"shape-mini-row\">");
        for (let c = 0; c < cols; c++) {
            html.push(`<span class="shape-mini-cell ${grid[r][c] ? "is-filled" : ""}"></span>`);
        }
        html.push("</span>");
    }
    return html.join("");
}

function renderInspector() {
    const selected = getPlacementById(state.selectedPlacementId);
    if (!selected) {
        refs.inspector.innerHTML = `<p class="empty-hint">Click a placed shape to edit properties.</p>`;
        return;
    }

    refs.inspector.innerHTML = `
        <div class="field-grid">
            <label>Shape ID<input id="field-shape-id" type="text" value="${selected.shapeId}" readonly /></label>
            <label>Column<input id="field-col" type="number" step="1" value="${selected.col}" /></label>
            <label>Row<input id="field-row" type="number" step="1" value="${selected.row}" /></label>
            <label>Health<input id="field-health" type="number" min="1" step="1" value="${selected.health}" /></label>
            <label>Prize
                <select id="field-prize">
                    ${PRIZE_OPTIONS.map(option => `<option value="${option}" ${selected.prize === option ? "selected" : ""}>${option || "none"}</option>`).join("")}
                </select>
            </label>
        </div>
        <div class="inspector-actions">
            <button id="delete-placement-btn" type="button">Delete Selected</button>
        </div>
    `;

    const colInput = document.getElementById("field-col");
    const rowInput = document.getElementById("field-row");
    const healthInput = document.getElementById("field-health");
    const prizeSelect = document.getElementById("field-prize");
    const deleteBtn = document.getElementById("delete-placement-btn");

    const commitPosition = () => {
        const next = {
            ...selected,
            col: Math.floor(Number(colInput.value) || 0),
            row: Math.floor(Number(rowInput.value) || 0),
        };
        const validation = getPlacementValidation(next, { ignorePlacementId: selected.id });
        if (!validation.valid) {
            setStatus(validation.reason);
            colInput.value = String(selected.col);
            rowInput.value = String(selected.row);
            return;
        }
        selected.col = next.col;
        selected.row = next.row;
        setStatus("Position updated.");
        renderAll();
    };

    colInput.addEventListener("change", commitPosition);
    rowInput.addEventListener("change", commitPosition);

    healthInput.addEventListener("change", () => {
        const value = Math.max(1, Math.floor(Number(healthInput.value) || 1));
        selected.health = value;
        healthInput.value = String(value);
        setStatus("Health updated.");
        renderAll();
    });

    prizeSelect.addEventListener("change", () => {
        const value = prizeSelect.value;
        selected.prize = PRIZE_SET.has(value) ? value : "";
        setStatus("Prize updated.");
        renderAll();
    });

    deleteBtn.addEventListener("click", () => {
        state.placements = state.placements.filter(item => item.id !== selected.id);
        state.selectedPlacementId = null;
        setStatus("Placement deleted.");
        renderAll();
    });
}

function renderMap() {
    const dpr = window.devicePixelRatio || 1;
    const mapCtx = refs.mapCanvas.getContext("2d");
    const gutterCtx = refs.gutterCanvas.getContext("2d");
    if (!mapCtx || !gutterCtx) return;

    mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gutterCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = refs.mapCanvas.clientWidth;
    const height = refs.mapCanvas.clientHeight;
    const gutterWidth = refs.gutterCanvas.clientWidth;
    const cell = state.cellSize;

    mapCtx.clearRect(0, 0, width, height);
    gutterCtx.clearRect(0, 0, gutterWidth, height);

    mapCtx.fillStyle = "#0f1f2a";
    mapCtx.fillRect(0, 0, width, height);
    gutterCtx.fillStyle = "#131313";
    gutterCtx.fillRect(0, 0, gutterWidth, height);

    const firstVisibleRow = Math.floor(state.cameraRowOffset);
    const visibleRows = Math.ceil(height / cell) + 2;
    const gridBottomY = Math.round(((MAX_GRID_ROW + 1) - state.cameraRowOffset) * cell);

    for (let r = firstVisibleRow - 1; r <= firstVisibleRow + visibleRows; r++) {
        if (r > MAX_GRID_ROW + 1) break;
        const y = Math.round((r - state.cameraRowOffset) * cell) + 0.5;
        const major = r % 5 === 0;
        mapCtx.strokeStyle = major ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.14)";
        mapCtx.beginPath();
        mapCtx.moveTo(0, y);
        mapCtx.lineTo(width, y);
        mapCtx.stroke();

        if (r <= MAX_GRID_ROW) {
            gutterCtx.fillStyle = major ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.7)";
            gutterCtx.font = major ? "600 14px monospace" : "400 13px monospace";
            gutterCtx.textAlign = "right";
            gutterCtx.textBaseline = "middle";
            gutterCtx.fillText(String(r), gutterWidth - 10, y + (cell * 0.5));
        }
    }

    const colLineBottom = Math.max(0, Math.min(gridBottomY, height));
    for (let c = 0; c <= state.gridColumns; c++) {
        const x = Math.round(c * cell) + 0.5;
        mapCtx.strokeStyle = c % 2 === 0 ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.16)";
        mapCtx.beginPath();
        mapCtx.moveTo(x, 0);
        mapCtx.lineTo(x, colLineBottom);
        mapCtx.stroke();
    }

    for (const placement of state.placements) {
        drawPlacement(mapCtx, placement, {
            selected: placement.id === state.selectedPlacementId,
            alpha: 0.85,
        });
    }

    const ghost = getGhostPlacement();
    if (ghost) {
        const validation = getPlacementValidation(ghost, {
            ignorePlacementId: state.dragState?.type === "move" ? state.dragState.placementId : null,
        });
        drawPlacement(mapCtx, ghost, {
            selected: false,
            alpha: validation.valid ? 0.5 : 0.35,
            overrideColor: validation.valid ? "#7dd3fc" : "#ff6b6b",
            dashed: true,
        });
    }
}

function drawPlacement(ctx, placement, { selected, alpha, overrideColor = "", dashed = false }) {
    const color = overrideColor || hashColor(placement.shapeId || getRelativeCellsFingerprint(placement.cells));
    const absolute = getAbsoluteCellsForPlacement(placement);
    const cell = state.cellSize;
    for (const occupied of absolute) {
        const x = occupied.col * cell;
        const y = (occupied.row - state.cameraRowOffset) * cell;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.restore();
        ctx.strokeStyle = "rgba(0,0,0,0.3)";
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
    }

    if (dashed) {
        ctx.save();
        ctx.setLineDash([8, 5]);
    }
    if (selected || dashed) {
        const cols = absolute.map(item => item.col);
        const rows = absolute.map(item => item.row);
        const minCol = Math.min(...cols);
        const maxCol = Math.max(...cols);
        const minRow = Math.min(...rows);
        const maxRow = Math.max(...rows);
        const x = minCol * cell + 1;
        const y = (minRow - state.cameraRowOffset) * cell + 1;
        const width = (maxCol - minCol + 1) * cell - 2;
        const height = (maxRow - minRow + 1) * cell - 2;
        ctx.lineWidth = 2;
        ctx.strokeStyle = selected ? "#ffffff" : "rgba(255,255,255,0.8)";
        ctx.strokeRect(x, y, width, height);
    }
    if (dashed) {
        ctx.restore();
    }
}

function renderStats() {
    const minRow = state.placements.length
        ? Math.min(...state.placements.map(item => item.row))
        : 0;
    const maxRow = state.placements.length
        ? Math.max(...state.placements.map(item => item.row + Math.max(...item.cells.map(([, dr]) => dr))))
        : 0;
    refs.stats.textContent = `Blocks: ${state.placements.length} | Rows in use: ${minRow}..${maxRow}`;
}

function renderAll() {
    renderPalette();
    renderMap();
    renderInspector();
    renderStats();
    refs.status.textContent = state.statusMessage;
    refs.overlapToggle.checked = state.preventOverlaps;
}

function startPaletteDrag(shapeId, event) {
    const shape = shapeById.get(shapeId);
    if (!shape) return;
    state.dragState = {
        type: "palette",
        pointerId: event.pointerId,
        shapeId,
        cells: cloneCells(shape.cells),
    };
    setStatus(`Dragging ${shapeId}. Drop on the map to place.`);
    renderAll();
}

function beginMovePlacement(placement, downCell, event) {
    state.dragState = {
        type: "move",
        pointerId: event.pointerId,
        placementId: placement.id,
        dragStarted: false,
        startClientX: event.clientX,
        startClientY: event.clientY,
        grabOffsetCol: downCell.col - placement.col,
        grabOffsetRow: downCell.row - placement.row,
        originalCol: placement.col,
        originalRow: placement.row,
        preview: null,
    };
}

function beginPan(event) {
    state.dragState = {
        type: "pan",
        pointerId: event.pointerId,
        startClientY: event.clientY,
        startCameraRowOffset: state.cameraRowOffset,
    };
}

function onMapPointerDown(event) {
    const point = getCanvasCoordinates(event, refs.mapCanvas);
    const cell = getCellAtCanvasPoint(point.x, point.y);
    if (!cell) {
        beginPan(event);
        return;
    }
    state.hoverCell = cell;
    const placement = getPlacementAtCell(cell.col, cell.row);
    if (placement) {
        state.selectedPlacementId = placement.id;
        beginMovePlacement(placement, cell, event);
        renderAll();
        return;
    }
    state.selectedPlacementId = null;
    beginPan(event);
    renderAll();
}

function onPointerMove(event) {
    const mapPoint = getCanvasCoordinates(event, refs.mapCanvas);
    if (mapPoint.inside) {
        state.hoverCell = getCellAtCanvasPoint(mapPoint.x, mapPoint.y);
    } else {
        state.hoverCell = null;
    }

    const drag = state.dragState;
    if (!drag) {
        renderMap();
        return;
    }

    if (drag.type === "pan") {
        const dy = event.clientY - drag.startClientY;
        state.cameraRowOffset = clampCameraRowOffset(drag.startCameraRowOffset - (dy / state.cellSize));
        renderAll();
        return;
    }

    if (drag.type === "move") {
        const movement = Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY);
        if (movement > 3) {
            drag.dragStarted = true;
        }
        if (drag.dragStarted && state.hoverCell) {
            const placement = getPlacementById(drag.placementId);
            if (placement) {
                drag.preview = {
                    ...placement,
                    col: state.hoverCell.col - drag.grabOffsetCol,
                    row: state.hoverCell.row - drag.grabOffsetRow,
                };
                renderAll();
            }
        }
        return;
    }

    if (drag.type === "palette") {
        renderAll();
    }
}

function onPointerUp(event) {
    const drag = state.dragState;
    if (!drag) return;

    if (drag.type === "palette" && state.hoverCell) {
        const candidate = createPlacement({
            shapeId: drag.shapeId,
            col: state.hoverCell.col,
            row: state.hoverCell.row,
            cells: drag.cells,
            health: 1,
            prize: "",
        });
        const validation = getPlacementValidation(candidate);
        if (validation.valid) {
            state.placements.push(candidate);
            state.selectedPlacementId = candidate.id;
            setStatus(`Placed ${candidate.shapeId} at (${candidate.col}, ${candidate.row}).`);
        } else {
            setStatus(validation.reason);
        }
    } else if (drag.type === "move") {
        const placement = getPlacementById(drag.placementId);
        if (placement && drag.preview && drag.dragStarted) {
            const validation = getPlacementValidation(drag.preview, { ignorePlacementId: placement.id });
            if (validation.valid) {
                placement.col = drag.preview.col;
                placement.row = drag.preview.row;
                setStatus(`Moved ${placement.shapeId} to (${placement.col}, ${placement.row}).`);
            } else {
                placement.col = drag.originalCol;
                placement.row = drag.originalRow;
                setStatus(validation.reason);
            }
        }
    }

    state.dragState = null;
    renderAll();
    void event;
}

function getExportDefs() {
    return [...state.placements]
        .sort((a, b) => a.row - b.row || a.col - b.col)
        .map(item => {
            const output = {
                col: item.col,
                row: item.row,
                cells: cloneCells(item.cells),
                health: item.health,
            };
            if (item.prize) output.prize = item.prize;
            if (item.shapeId) output.shapeId = item.shapeId;
            return output;
        });
}

function validateDefsForRuntime(defs) {
    defs.forEach((def, index) => {
        expandBlockerCells(def);
        const health = Number(def.health);
        if (!Number.isFinite(health) || health <= 0) {
            throw new Error(`Entry ${index} has invalid health.`);
        }
        if (def.prize && !PRIZE_SET.has(def.prize)) {
            throw new Error(`Entry ${index} has invalid prize value.`);
        }
    });
}

function downloadJson() {
    const defs = getExportDefs();
    validateDefsForRuntime(defs);
    const json = JSON.stringify(defs, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blocker-grid-defs.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${defs.length} blockers to blocker-grid-defs.json.`);
}

function formatCellsAsJs(cells) {
    return `[${cells.map(([dc, dr]) => `[${dc}, ${dr}]`).join(", ")}]`;
}

function getJsConstantText() {
    const defs = getExportDefs();
    validateDefsForRuntime(defs);
    const lines = [];
    lines.push("const DEFAULT_BLOCKER_GRID_DEFS = [");
    for (const def of defs) {
        const enumKey = enumKeyByValue.get(def.shapeId || "");
        const shape = def.shapeId ? shapeById.get(def.shapeId) : null;
        const sameCatalogCells = shape
            ? getRelativeCellsFingerprint(shape.cells) === getRelativeCellsFingerprint(def.cells)
            : false;
        const cellsExpr = enumKey && sameCatalogCells
            ? `getBlockerCatalogCells(BlockerShapeId.${enumKey})`
            : formatCellsAsJs(def.cells);
        const parts = [
            `col: ${def.col}`,
            `row: ${def.row}`,
            `cells: ${cellsExpr}`,
            `health: ${def.health}`,
        ];
        if (def.prize) parts.push(`prize: "${def.prize}"`);
        if (def.shapeId) parts.push(`shapeId: "${def.shapeId}"`);
        lines.push(`  { ${parts.join(", ")} },`);
    }
    lines.push("];");
    return `import { BlockerShapeId, getBlockerCatalogCells } from "./blocker-shape-catalog.js";\n\n${lines.join("\n")}\n`;
}

async function copyJsConstant() {
    const text = getJsConstantText();
    try {
        await navigator.clipboard.writeText(text);
        setStatus("Copied DEFAULT_BLOCKER_GRID_DEFS JS constant to clipboard.");
    } catch {
        setStatus("Clipboard not available. Copy failed.");
    }
}

function validateImportedDefs(defs) {
    if (!Array.isArray(defs)) {
        throw new Error("Imported data must be an array of blocker defs.");
    }
    validateDefsForRuntime(defs);
    const imported = defs.map((def, index) => {
        const { anchorCol, anchorRow, relativeCells } = expandBlockerCells(def);
        const health = Number(def.health);
        if (!Number.isFinite(health) || health <= 0) {
            throw new Error(`Entry ${index} has invalid health.`);
        }
        const shapeId = typeof def.shapeId === "string" ? def.shapeId : "";
        const prize = PRIZE_SET.has(def.prize) ? def.prize : "";
        const placement = createPlacement({
            shapeId,
            col: anchorCol,
            row: anchorRow,
            cells: relativeCells,
            health,
            prize,
        });
        const validation = getPlacementValidation(placement, { ignorePlacementId: placement.id });
        if (!validation.valid) {
            throw new Error(`Entry ${index} invalid: ${validation.reason}`);
        }
        return placement;
    });
    return imported;
}

async function importJsonFile(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const importedPlacements = validateImportedDefs(parsed);
    state.placements = importedPlacements;
    state.selectedPlacementId = importedPlacements[0]?.id ?? null;
    setStatus(`Imported ${importedPlacements.length} blockers from JSON.`);
    renderAll();
}

function bindEvents() {
    refs.overlapToggle.addEventListener("change", () => {
        state.preventOverlaps = refs.overlapToggle.checked;
        setStatus(state.preventOverlaps ? "Overlap prevention enabled." : "Overlap prevention disabled.");
        renderAll();
    });

    refs.clearMapBtn.addEventListener("click", () => {
        state.placements = [];
        state.selectedPlacementId = null;
        setStatus("Map cleared.");
        renderAll();
    });

    refs.mapCanvas.addEventListener("wheel", (event) => {
        event.preventDefault();
        state.cameraRowOffset = clampCameraRowOffset(state.cameraRowOffset + (event.deltaY / state.cellSize));
        renderAll();
    }, { passive: false });

    refs.mapCanvas.addEventListener("pointerdown", onMapPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("resize", () => {
        resizeCanvases();
        renderAll();
    });

    refs.exportJsonBtn.addEventListener("click", downloadJson);
    refs.copyJsBtn.addEventListener("click", () => {
        void copyJsConstant();
    });
    refs.importJsonBtn.addEventListener("click", () => {
        refs.importJsonInput.click();
    });
    refs.importJsonInput.addEventListener("change", () => {
        const file = refs.importJsonInput.files?.[0];
        if (!file) return;
        void importJsonFile(file)
            .catch((error) => {
                setStatus(`Import failed: ${error.message}`);
            })
            .finally(() => {
                refs.importJsonInput.value = "";
            });
    });
}

function init() {
    bindEvents();
    resizeCanvases();
    state.cameraRowOffset = clampCameraRowOffset(state.cameraRowOffset);
    renderAll();
}

init();
