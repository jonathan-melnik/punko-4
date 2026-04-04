#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

SOURCE_DIR="${PROJECT_ROOT}/dist/versions"
OUTPUT_DIR="${PROJECT_ROOT}/playables/netlify"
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

echo "Preparing Netlify output..."
echo "Source: ${SOURCE_DIR}"
echo "Map:    ${MAP_FILE}"
echo "Output: ${OUTPUT_DIR}"

# Build a validated TSV mapping from JSON:
# version<TAB>number<TAB>playableFileName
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

const usedNumbers = new Set();
for (const entry of entries) {
    if (!entry || typeof entry.version !== "string" || typeof entry.playable !== "string" || typeof entry.number !== "number") {
        console.error("Each mapping must include fields: version (string), number (number), playable (string)");
        process.exit(1);
    }
    if (!entry.version.trim() || !entry.playable.trim()) {
        console.error("Mapping fields cannot be empty");
        process.exit(1);
    }
    if (!Number.isInteger(entry.number) || entry.number <= 0) {
        console.error("number must be a positive integer");
        process.exit(1);
    }
    if (usedNumbers.has(entry.number)) {
        console.error(`Duplicate number detected: ${entry.number}`);
        process.exit(1);
    }
    usedNumbers.add(entry.number);
    const fileName = `${entry.number} - Playable - ${entry.playable}.html`;
    process.stdout.write(`${entry.version}\t${entry.number}\t${fileName}\n`);
}
' "${MAP_FILE}" > "${MAPPING_TSV}"

# Build Netlify output with only AppLovin variant:
# playables/netlify/<number>/<number - Playable - name>.html
while IFS=$'\t' read -r version_name number file_name; do
    source_file="${SOURCE_DIR}/${version_name}/applovin/index.html"
    number_dir="${OUTPUT_DIR}/${number}"
    target_file="${number_dir}/${file_name}"

    if [[ ! -f "${source_file}" ]]; then
        echo "Error: missing AppLovin source for '${version_name}': ${source_file}" >&2
        exit 1
    fi

    mkdir -p "${number_dir}"
    if [[ -e "${target_file}" ]]; then
        echo "Error: duplicate Netlify target file '${target_file}'" >&2
        exit 1
    fi

    cp "${source_file}" "${target_file}"
    echo "Created: ${target_file}"
done < "${MAPPING_TSV}"

echo "Done. Netlify output is in: ${OUTPUT_DIR}"
