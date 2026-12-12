/**
 * Parity: MapBuildingSystem centring rule (item 10). The start cell now comes from Rust/WASM
 * (mapBuildingStart). Over every building size against every block size, and seeded origins,
 * the live placeBuildingInBlock must put the building at the frozen start cell, including
 * oversized buildings that start before the origin.
 */
import { describe, it, expect } from 'vitest';
import { MapGridSystem } from '../../src/js/game/MapGridSystem.js';
import { MapBuildingSystem } from '../../src/js/game/MapBuildingSystem.js';
import { referenceBuildingStart } from './reference/MapBuildingRules.js';

const roadsNone = { isRoad: () => false };

describe('MapBuildingSystem centring parity', () => {
    it('placeBuildingInBlock starts where the frozen formula says for every size pair', () => {
        const grid = new MapGridSystem({ gridWidth: 40, gridHeight: 40 });
        const sizes = [1, 2, 3, 4];
        let placedCount = 0;
        let a = 1010;
        for (const blockW of [1, 2, 3, 4, 5, 6, 7]) {
            for (const blockH of [1, 2, 3, 4, 5, 6, 7]) {
                for (const bw of sizes) {
                    for (const bh of sizes) {
                        a = (a * 1103515245 + 12345) >>> 0;
                        const ox = 3 + (a % 20);
                        const oy = 3 + ((a >>> 7) % 20);
                        const sys = new MapBuildingSystem(grid, roadsNone, { zoneSystem: null }, null);
                        const block = { id: 'b', bounds: { x: ox, y: oy, width: blockW, height: blockH }, buildings: [], zone: null };
                        const location = { id: `loc-${blockW}-${blockH}-${bw}-${bh}`, type: 'residence', position: null };
                        const placed = sys.placeBuildingInBlock(location, block, { width: bw, height: bh });
                        if (placed) {
                            placedCount++;
                            expect(placed.position.x).toBe(referenceBuildingStart(ox, blockW, bw));
                            expect(placed.position.y).toBe(referenceBuildingStart(oy, blockH, bh));
                        }
                    }
                }
            }
        }
        expect(placedCount).toBeGreaterThan(100);
    });
});
