/**
 * mapZones.js
 * Zone definitions for the city map
 * Defines residential, commercial, industrial, education, finance, government, and park zones
 */

import { tableZoneTypes, tableZoneDefinitions } from '../wasm/core.js';

// Both tables are built in Rust (crates/ds-core/src/tables/map_zones.rs) as plain
// JS objects, identical to the old literals. The lookup functions below stay in JS.
export const ZONE_TYPES = tableZoneTypes();

// The zones partition the 30x30 grid (0..29 on both axes): every cell
// belongs to exactly one zone, so getZoneAt() never depends on array order
// (#77) and every WorldMap location resolves to a zone (#1927).
export const ZONE_DEFINITIONS = tableZoneDefinitions();

/**
 * Get zone by ID
 */
export function getZoneById(zoneId) {
    return ZONE_DEFINITIONS.find(zone => zone.id === zoneId);
}

/**
 * Get zones by type
 */
export function getZonesByType(type) {
    return ZONE_DEFINITIONS.filter(zone => zone.type === type);
}

/**
 * Get zone at grid coordinates
 */
export function getZoneAt(x, y) {
    return ZONE_DEFINITIONS.find(zone => 
        x >= zone.bounds.minX && 
        x <= zone.bounds.maxX &&
        y >= zone.bounds.minY && 
        y <= zone.bounds.maxY
    );
}

/**
 * Get all zones
 */
export function getAllZones() {
    return ZONE_DEFINITIONS;
}
