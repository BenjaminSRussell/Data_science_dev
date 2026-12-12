/** Frozen pre-port copies of MapBlockSystem's centre and size-fit rules (playtest round 22 parity reference). */
export function referenceCenter(minX, minY, width, height) {
    return { x: minX + Math.floor(width / 2), y: minY + Math.floor(height / 2) };
}

export function referenceFits(width, height, minWidth, minHeight) {
    return width >= minWidth && height >= minHeight;
}
