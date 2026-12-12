/**
 * Frozen pre-port copies of MapZoneSystem.isInZone and getZonesInRect's overlap test
 * (playtest round 14 parity reference).
 */
export function referencePointInZone(zone, x, y) {
    return x >= zone.bounds.minX && x <= zone.bounds.maxX && y >= zone.bounds.minY && y <= zone.bounds.maxY;
}

export function referenceOverlap(zone, minX, minY, maxX, maxY) {
    return !(zone.bounds.maxX < minX || zone.bounds.minX > maxX || zone.bounds.maxY < minY || zone.bounds.minY > maxY);
}
