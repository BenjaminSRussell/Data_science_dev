import { describe, it, expect, beforeEach } from 'vitest';
import { MapBlockSystem } from '../../src/js/game/MapBlockSystem.js';

// Mock dependencies. Each test gets fresh mocks so per-test overrides don't leak.
const makeGridSystem = () => ({
    gridWidth: 10,
    gridHeight: 10,
    getGridKey(x, y) {
        return `${x}-${y}`;
    },
    // Returns every cell in the rectangle, as the real grid system does
    getGridRect(x, y, width, height) {
        const cells = [];
        for (let dy = 0; dy < height; dy++) {
            for (let dx = 0; dx < width; dx++) {
                cells.push({ x: x + dx, y: y + dy });
            }
        }
        return cells;
    }
});

const makeRoadSystem = () => ({
    isRoad(x, y) {
        return false;
    }
});

const makeZoneSystem = () => ({
    getZoneAt(x, y) {
        return null;
    },
    getZonesByType(type) {
        return [];
    }
});

describe('MapBlockSystem', () => {
    let gridSystem;
    let roadSystem;
    let zoneSystem;
    let mapBlockSystem;

    beforeEach(() => {
        gridSystem = makeGridSystem();
        roadSystem = makeRoadSystem();
        zoneSystem = makeZoneSystem();
        mapBlockSystem = new MapBlockSystem(gridSystem, roadSystem, zoneSystem);
    });

    it('should generate blocks on construction', () => {
        expect(mapBlockSystem.blocks).toBeDefined();
        expect(mapBlockSystem.blockGrid).toBeDefined();
        // With no roads the whole 10x10 grid is one block
        expect(mapBlockSystem.blocks).toHaveLength(1);
        expect(mapBlockSystem.blockGrid.get('9-9')).toBe(mapBlockSystem.blocks[0].id);
    });

    describe('findBlockBoundaries', () => {
        it('should expand to the full grid without roads or visited cells', () => {
            const block = mapBlockSystem.findBlockBoundaries(0, 0, new Set());
            expect(block).toEqual({
                id: 'block-0-0',
                bounds: { x: 0, y: 0, width: 10, height: 10 },
                center: { x: 5, y: 5 },
                zone: null,
                locations: [],
                buildings: []
            });
        });

        it('should stop growth at a road that runs along the block edge', () => {
            // Road column at x=4 and row at y=4 bound a 4x4 block from (0,0)
            roadSystem.isRoad = (x, y) => x === 4 || y === 4;
            const block = mapBlockSystem.findBlockBoundaries(0, 0, new Set());
            expect(block.bounds).toEqual({ x: 0, y: 0, width: 4, height: 4 });
            expect(block.center).toEqual({ x: 2, y: 2 });
        });
    });

    describe('assignBlocksToZones', () => {
        it('should set block.zone via getZoneAt(center)', () => {
            const block = { center: { x: 1, y: 1 }, zone: null };
            zoneSystem.getZoneAt = (x, y) => {
                expect([x, y]).toEqual([1, 1]);
                return { id: 'zone1' };
            };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.assignBlocksToZones();
            expect(block.zone).toBe('zone1');
        });

        it('should leave block.zone null if no zone is found', () => {
            const block = { center: { x: 1, y: 1 }, zone: null };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.assignBlocksToZones();
            expect(block.zone).toBe(null);
        });
    });

    describe('getBlockAt', () => {
        it('should return the block whose id is stored in blockGrid', () => {
            const block = { id: 'b1', bounds: { x: 0, y: 0, width: 1, height: 1 }, locations: [] };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.blockGrid.set('0-0', 'b1');
            expect(mapBlockSystem.getBlockAt(0, 0)).toBe(block);
        });

        it('should return null for a cell not in blockGrid', () => {
            expect(mapBlockSystem.getBlockAt(20, 20)).toBe(null);
        });
    });

    describe('assignLocationToBlock', () => {
        it('should not push duplicate locations', () => {
            const block = { id: 'b1', locations: [] };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.assignLocationToBlock('loc1', 'b1');
            mapBlockSystem.assignLocationToBlock('loc1', 'b1');
            expect(block.locations).toEqual(['loc1']);
        });

        it('should be a no-op for unknown blockId', () => {
            const block = { id: 'b1', locations: [] };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.assignLocationToBlock('loc1', 'unknownBlockId');
            expect(block.locations).toEqual([]);
        });
    });

    describe('findAvailableBlock', () => {
        it('should prefer the largest empty block that fits', () => {
            zoneSystem.getZonesByType = () => [{ id: 'z1' }];
            const block1 = { id: 'b1', zone: 'z1', bounds: { width: 5, height: 5 }, locations: [] };
            const block2 = { id: 'b2', zone: 'z1', bounds: { width: 4, height: 4 }, locations: [] };
            const tooSmall = { id: 'b3', zone: 'z1', bounds: { width: 2, height: 2 }, locations: [] };
            mapBlockSystem.blocks = [block2, tooSmall, block1];
            expect(mapBlockSystem.findAvailableBlock('type1', { width: 4, height: 4 })).toBe(block1);
        });

        it('should fall back to the least-crowded block that fits when none is empty', () => {
            zoneSystem.getZonesByType = () => [{ id: 'z1' }];
            const crowded = { id: 'b1', zone: 'z1', bounds: { width: 5, height: 5 }, locations: ['a', 'b'] };
            const lighter = { id: 'b2', zone: 'z1', bounds: { width: 4, height: 4 }, locations: ['a'] };
            mapBlockSystem.blocks = [crowded, lighter];
            expect(mapBlockSystem.findAvailableBlock('type1', { width: 4, height: 4 })).toBe(lighter);
        });

        it('should return null when zone type has none', () => {
            zoneSystem.getZonesByType = () => [];
            mapBlockSystem.blocks = [{ id: 'b1', zone: 'z1', bounds: { width: 5, height: 5 }, locations: [] }];
            expect(mapBlockSystem.findAvailableBlock('type1', { width: 1, height: 1 })).toBe(null);
        });
    });

    describe('getBlockData', () => {
        it('should return {blocks, blockGrid}', () => {
            const block = { id: 'b1', bounds: { x: 0, y: 0, width: 1, height: 1 }, locations: [] };
            mapBlockSystem.blocks = [block];
            mapBlockSystem.blockGrid = new Map([['0-0', 'b1']]);
            expect(mapBlockSystem.getBlockData()).toEqual({
                blocks: [block],
                blockGrid: [['0-0', 'b1']]
            });
        });
    });
});
