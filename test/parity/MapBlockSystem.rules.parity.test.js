/**
 * Parity: MapBlockSystem centre and size-fit rules (item 9). Block centres and the fit test used
 * by findAvailableBlock now come from Rust/WASM (mapBlockCenter, mapBlockFits). The live blocks
 * on several grids with roads must have the frozen centres, and findAvailableBlock must return
 * the same block as a frozen selection over seeded size requirements.
 */
import { describe, it, expect } from 'vitest';
import { MapGridSystem } from '../../src/js/game/MapGridSystem.js';
import { MapBlockSystem } from '../../src/js/game/MapBlockSystem.js';
import { referenceCenter, referenceFits } from './reference/MapBlockRules.js';

function stubRoads(grid, roadCells) {
    return { isRoad: (x, y) => roadCells.has(`${x},${y}`) };
}
const noZones = { getZoneAt: () => null, getZonesByType: () => [] };

describe('MapBlockSystem rules parity', () => {
    it('block centres match the frozen formula on grids with roads', () => {
        for (const size of [7, 10, 13]) {
            const grid = new MapGridSystem({ gridWidth: size, gridHeight: size });
            const roads = new Set();
            for (let i = 0; i < size; i += 4) {
                for (let k = 0; k < size; k++) { roads.add(`${i},${k}`); roads.add(`${k},${i}`); }
            }
            const sys = new MapBlockSystem(grid, stubRoads(grid, roads), noZones);
            expect(sys.blocks.length).toBeGreaterThan(0);
            for (const block of sys.blocks) {
                expect(block.center).toEqual(referenceCenter(block.bounds.x, block.bounds.y, block.bounds.width, block.bounds.height));
            }
        }
    });

    it('findAvailableBlock returns a block the frozen fit rule accepts, or null when none fits', () => {
        const grid = new MapGridSystem({ gridWidth: 12, gridHeight: 12 });
        const roads = new Set();
        for (let k = 0; k < 12; k++) { roads.add(`5,${k}`); roads.add(`${k},8`); }
        // One zone covering the grid, so every block is available to findAvailableBlock.
        const oneZone = { id: 'z' };
        const zones = { getZoneAt: () => oneZone, getZonesByType: () => [oneZone] };
        const sys = new MapBlockSystem(grid, stubRoads(grid, roads), zones);
        let a = 909;
        for (let i = 0; i < 500; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const minW = (a % 6) + 1;
            const minH = ((a >>> 6) % 6) + 1;
            const anyFits = sys.blocks.some(b => referenceFits(b.bounds.width, b.bounds.height, minW, minH));
            const picked = sys.findAvailableBlock('any', { width: minW, height: minH });
            if (!anyFits) {
                expect(picked).toBeNull();
            } else {
                expect(picked).not.toBeNull();
                expect(referenceFits(picked.bounds.width, picked.bounds.height, minW, minH)).toBe(true);
            }
        }
    });
});
