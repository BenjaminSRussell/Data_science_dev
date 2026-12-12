/** Frozen pre-port copies of MapGridSystem's cell rules (playtest round 20 parity reference). */
export function referenceIsValid(x, y, minX, maxX, minY, maxY) {
    return Number.isInteger(x) && Number.isInteger(y) &&
           x >= minX && x <= maxX && y >= minY && y <= maxY;
}

export function referenceClampCoord(v, minV, maxV) {
    return Math.max(minV, Math.min(maxV, Math.floor(v)));
}

export function referenceInCircle(centerX, centerY, radius, x, y) {
    const dx = x - centerX;
    const dy = y - centerY;
    return dx * dx + dy * dy <= radius * radius;
}
