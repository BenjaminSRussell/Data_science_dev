/** Frozen pre-port copies of MapHelpers' sale price and grid percent (playtest round 29 parity reference). */
export function referenceSalePrice(price) {
    return Math.floor(price * 0.5);
}

export function referencePercent(value, gridSize) {
    return (value / gridSize) * 100;
}
