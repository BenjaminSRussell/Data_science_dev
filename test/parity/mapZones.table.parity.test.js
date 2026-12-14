/**
 * Table parity: src/js/data/mapZones.js now gets ZONE_TYPES and ZONE_DEFINITIONS
 * from Rust (crates/ds-core/src/tables/map_zones.rs). The tables must match the
 * frozen original literals exactly, and the lookup functions, which stay in JS,
 * must answer the same on the Rust-built table.
 */
import { describe, it, expect } from 'vitest';
import * as live from '../../src/js/data/mapZones.js';
import * as ref from './reference/mapZones.js';
import { tableDiffs, countLeaves } from './tableParity.js';

describe('mapZones.js tables built in Rust', () => {
    it('exports the same names as the original', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(ref).sort());
    });

    it('ZONE_TYPES matches the original literal', () => {
        expect(countLeaves(ref.ZONE_TYPES)).toBe(8);
        expect(Object.keys(live.ZONE_TYPES).length).toBeGreaterThan(0);
        expect(tableDiffs(live.ZONE_TYPES, ref.ZONE_TYPES)).toEqual([]);
    });

    it('ZONE_DEFINITIONS matches the original literal', () => {
        expect(countLeaves(ref.ZONE_DEFINITIONS)).toBe(121);
        expect(live.ZONE_DEFINITIONS.length).toBeGreaterThan(0);
        expect(tableDiffs(live.ZONE_DEFINITIONS, ref.ZONE_DEFINITIONS)).toEqual([]);
    });

    it('getAllZones returns the shared table', () => {
        expect(live.getAllZones()).toBe(live.ZONE_DEFINITIONS);
        expect(tableDiffs(live.getAllZones(), ref.getAllZones())).toEqual([]);
    });

    it('getZoneAt answers the same for every cell and off-grid points', () => {
        const pts = [];
        for (let x = -1; x <= 30; x++) for (let y = -1; y <= 30; y++) pts.push([x, y]);
        pts.push([4.5, 12], [NaN, 3], ['10', '20'], [undefined, 0]);
        for (const [x, y] of pts) {
            expect(live.getZoneAt(x, y)?.id, `(${x}, ${y})`).toBe(ref.getZoneAt(x, y)?.id);
        }
    });

    it('getZoneById and getZonesByType answer the same', () => {
        for (const id of [...ref.ZONE_DEFINITIONS.map(z => z.id), 'nope', undefined]) {
            expect(tableDiffs(live.getZoneById(id), ref.getZoneById(id))).toEqual([]);
        }
        for (const type of [...Object.values(ref.ZONE_TYPES), 'nope']) {
            expect(tableDiffs(live.getZonesByType(type), ref.getZonesByType(type))).toEqual([]);
        }
    });
});
