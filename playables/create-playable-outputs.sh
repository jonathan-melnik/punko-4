#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

SOURCE_DIR="${PROJECT_ROOT}/dist/versions"
OUTPUT_DIR="${PROJECT_ROOT}/playables/upload"
MAP_FILE="${PROJECT_ROOT}/playables/playable-names.json"

if [[ ! -d "${SOURCE_DIR}" ]]; then
    echo "Error: source directory not found: ${SOURCE_DIR}" >&2
    exit 1
fi

if [[ ! -f "${MAP_FILE}" ]]; then
    echo "Error: playable map not found: ${MAP_FILE}" >&2
    exit 1
fi

if ! command -v node >/dev/null 2>&1; then
    echo "Error: node is required but not found in PATH." >&2
    exit 1
fi

mkdir -p "$(dirname -- "${OUTPUT_DIR}")"
rm -rf "${OUTPUT_DIR}"
mkdir -p "${OUTPUT_DIR}"

echo "Preparing playable upload output..."
echo "Source: ${SOURCE_DIR}"
echo "Map:    ${MAP_FILE}"
echo "Output: ${OUTPUT_DIR}"

# Build a validated TSV mapping from JSON: version<TAB>playable.
MAPPING_TSV="$(mktemp)"
cleanup() {
    rm -f "${MAPPING_TSV}"
}
trap cleanup EXIT

node --input-type=module -e '
import fs from "fs";
const mapFile = process.argv[1];
const raw = fs.readFileSync(mapFile, "utf8");
const entries = JSON.parse(raw);
if (!Array.isArray(entries)) {
    console.error("playable-names.json must be an array");
    process.exit(1);
}
for (const entry of entries) {
    if (!entry || typeof entry.version !== "string" || typeof entry.playable !== "string") {
        console.error("Each mapping must have string fields: version, playable");
        process.exit(1);
    }
    if (typeof entry.number !== "number") {
        console.error("Each mapping must have number field: number");
        process.exit(1);
    }
    if (!entry.version.trim() || !entry.playable.trim()) {
        console.error("Mapping fields cannot be empty");
        process.exit(1);
    }    
    process.stdout.write(`${entry.version}\t${entry.number} - Playable - ${entry.playable}\n`);
}
' "${MAP_FILE}" > "${MAPPING_TSV}"

# Ensure every source version has a rename mapping.
for source_path in "${SOURCE_DIR}"/*; do
    [[ -d "${source_path}" ]] || continue
    version_name="$(basename -- "${source_path}")"
    playable_name="$(awk -F $'\t' -v version="${version_name}" '$1 == version { print $2; exit }' "${MAPPING_TSV}")"
    if [[ -z "${playable_name}" ]]; then
        echo "Error: missing mapping for version '${version_name}' in ${MAP_FILE}" >&2
        exit 1
    fi
done

# Build mapped output and rename all copied index.html files.
for source_path in "${SOURCE_DIR}"/*; do
    [[ -d "${source_path}" ]] || continue
    version_name="$(basename -- "${source_path}")"
    playable_name="$(awk -F $'\t' -v version="${version_name}" '$1 == version { print $2; exit }' "${MAPPING_TSV}")"
    target_path="${OUTPUT_DIR}/${playable_name}"
    renamed_html="${playable_name}.html"

    if [[ -e "${target_path}" ]]; then
        echo "Error: duplicate playable target folder '${playable_name}'" >&2
        exit 1
    fi

    cp -R "${source_path}" "${target_path}"
    node --input-type=module -e '
import fs from "fs";
import path from "path";

const root = process.argv[1];
const renamedHtml = process.argv[2];

const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(fullPath);
            continue;
        }
        if (entry.isFile() && entry.name === "index.html") {
            const target = path.join(dir, renamedHtml);
            fs.renameSync(fullPath, target);
        }
    }
};

walk(root);
' "${target_path}" "${renamed_html}"
    rm -f "${target_path}/${renamed_html}"

    echo "Created: ${target_path}"
done

echo "Done. Upload-ready playables are in: ${OUTPUT_DIR}"
