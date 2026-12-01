import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MapAssetPlacer } from '../../src/js/game/MapAssetPlacer.js';

describe('MapAssetPlacer', () => {
    let mapAssetPlacer;
    let mockGridSystem;
    let mockRoadSystem;
    let mockBuildingSystem;

    beforeEach(() => {
        mockGridSystem = {
            isValidGridCoord: vi.fn(() => true),
            getGridKey: vi.fn((x, y) => `${x},${y}`),
        };

        mockRoadSystem = {
            isRoad: vi.fn(() => false),
        };

        mockBuildingSystem = {
            getBuildingAt: vi.fn(() => null),
        };

        mapAssetPlacer = new MapAssetPlacer(mockGridSystem, mockRoadSystem, mockBuildingSystem);
    });

    describe('canPlaceAsset', () => {
        it('should return false when out of grid bounds', () => {
            mockGridSystem.isValidGridCoord.mockReturnValue(false);
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 1, 1)).toBe(false);
        });

        it('should return false for a non-positive footprint', () => {
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 0, 1)).toBe(false);
        });

        it('should return false when tile is a road', () => {
            mockRoadSystem.isRoad.mockReturnValue(true);
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 1, 1)).toBe(false);
        });

        it('should return false when tile has a building', () => {
            mockBuildingSystem.getBuildingAt.mockReturnValue({ id: 'bank' });
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 1, 1)).toBe(false);
        });

        it('should return false when tile has another asset, but allow the asset itself', () => {
            mapAssetPlacer.placeAsset({ id: 'other', x: 0, y: 0 });
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 1, 1)).toBe(false);
            expect(mapAssetPlacer.canPlaceAsset(0, 0, 1, 1, 'other')).toBe(true);
        });
    });

    describe('placeAsset', () => {
        it('should store asset and mark multi-cell footprint', () => {
            const placed = mapAssetPlacer.placeAsset({ id: 'asset1', x: 0, y: 0, width: 2, height: 2 });
            expect(placed).toBe(true);
            expect(mapAssetPlacer.getAllAssets()).toHaveLength(1);
            expect(mapAssetPlacer.assetGrid.get('0,0')).toBe('asset1');
            expect(mapAssetPlacer.assetGrid.get('0,1')).toBe('asset1');
            expect(mapAssetPlacer.assetGrid.get('1,0')).toBe('asset1');
            expect(mapAssetPlacer.assetGrid.get('1,1')).toBe('asset1');
        });

        it('should reject an invalid footprint', () => {
            expect(mapAssetPlacer.placeAsset({ id: 'bad', x: 0.5, y: 0 })).toBe(false);
            expect(mapAssetPlacer.getAllAssets()).toHaveLength(0);
        });
    });

    describe('findAvailablePosition', () => {
        it('should return preferred spot if free', () => {
            expect(mapAssetPlacer.findAvailablePosition(0, 0, 1, 1)).toEqual({ x: 0, y: 0 });
        });

        it('should spiral-search to the nearest free cell if preferred spot is occupied', () => {
            mapAssetPlacer.placeAsset({ id: 'blocker', x: 0, y: 0 });
            const pos = mapAssetPlacer.findAvailablePosition(0, 0, 1, 1);
            // Nearest ring cells are the four orthogonal neighbours; the first in ring order is (0, -1)
            expect(pos).toEqual({ x: 0, y: -1 });
        });

        it('should return null if no available position within maxRadius', () => {
            mockGridSystem.isValidGridCoord.mockReturnValue(false);
            expect(mapAssetPlacer.findAvailablePosition(0, 0, 1, 1, 2)).toBeNull();
        });
    });

    describe('removeAsset', () => {
        it('should unmark cells and remove from assets', () => {
            mapAssetPlacer.placeAsset({ id: 'asset1', x: 0, y: 0, width: 2, height: 2 });
            expect(mapAssetPlacer.removeAsset('asset1')).toBe(true);
            expect(mapAssetPlacer.getAllAssets()).toHaveLength(0);
            expect(mapAssetPlacer.assetGrid.size).toBe(0);
        });

        it('should return false for unknown id', () => {
            expect(mapAssetPlacer.removeAsset('unknown')).toBe(false);
        });
    });
});
