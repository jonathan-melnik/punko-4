function createSpawnGroup(alignment, x, y) {
    const positions = [];
    const spacingX = 25;
    const spacingY = 17;

    // Symbols map directly to enemy types - the enemy manager will resolve them based on skin
    // Using symbols directly instead of class names allows skin-specific enemies to be used
    const validSymbols = ["M", "F", "B", "b", "x"]; // x is backward compatibility for M

    // Find the maximum width to center rows properly
    const maxWidth = Math.max(...alignment.map(row => row.length));

    // Process each row
    alignment.forEach((row, rowIndex) => {
        // Center the row based on max width
        const rowOffset = (maxWidth - row.length) / 2;

        // Process each character in the row
        for (let colIndex = 0; colIndex < row.length; colIndex++) {
            const char = row[colIndex];
            // Check if character is a valid enemy symbol
            if (validSymbols.includes(char)) {
                // Calculate position relative to center
                const offsetX = (colIndex + rowOffset - maxWidth / 2) * spacingX;
                const offsetY = (rowIndex - (alignment.length - 1) / 2) * spacingY;

                // Use symbol directly - enemy manager will resolve to correct class based on skin
                // x maps to M for backward compatibility
                const symbol = char === "x" ? "M" : char;

                positions.push({
                    x: x + offsetX,
                    y: y + offsetY,
                    enemyType: symbol, // Now using symbol instead of class name
                });
            }
        }
    });

    return positions;
}

export { createSpawnGroup };
