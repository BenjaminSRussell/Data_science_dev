import { describe, it, expect, beforeAll } from 'vitest';
import { MapGridSystem } from '../../src/js/game/MapGridSystem.js';

describe('MapGridSystem', () => {
    let gridSystem;

    beforeAll(() => {
        gridSystem = new MapGridSystem({ gridWidth: 10, gridHeight: 10, tileSize: 20 });
    });

    it('should correctly convert grid coordinates to pixel coordinates', () => {
        expect(gridSystem.gridToPixel(0, 0)).toEqual({ x: 10, y: 10 });
        expect(gridSystem.gridToPixel(5, 5)).toEqual({ x: 110, y: 110 });
        expect(gridSystem.gridToPixel(9, 9)).toEqual({ x: 190, y: 190 });
    });

    it('should correctly convert pixel coordinates to grid coordinates', () => {
        expect(gridSystem.pixelToGrid(10, 10)).toEqual({ x: 0, y: 0 });
        expect(gridSystem.pixelToGrid(105, 105)).toEqual({ x: 5, y: 5 });
        expect(gridSystem.pixelToGrid(190, 190)).toEqual({ x: 9, y: 9 });
    });

    it('should handle custom tile size in gridToPixel and pixelToGrid', () => {
        const customGridSystem = new MapGridSystem({ gridWidth: 10, gridHeight: 10, tileSize: 30 });
        expect(customGridSystem.gridToPixel(0, 0)).toEqual({ x: 15, y: 15 });
        expect(customGridSystem.pixelToGrid(15, 15)).toEqual({ x: 0, y: 0 });
        expect(customGridSystem.gridToPixel(5, 5)).toEqual({ x: 165, y: 165 });
        expect(customGridSystem.pixelToGrid(165, 165)).toEqual({ x: 5, y: 5 });
    });

    it('should correctly convert percent to grid coordinates', () => {
        expect(gridSystem.percentToGrid(0, 0, 200, 200)).toEqual({ x: 0, y: 0 });
        expect(gridSystem.percentToGrid(50, 50, 200, 200)).toEqual({ x: 5, y: 5 });
    });

    it('should correctly convert grid coordinates to percent', () => {
        expect(gridSystem.gridToPercent(0, 0, 200, 200)).toEqual({ x: 5, y: 5 });
        expect(gridSystem.gridToPercent(9, 9, 200, 200)).toEqual({ x: 95, y: 95 });
    });

    it('should validate grid coordinates at exact bounds', () => {
        expect(gridSystem.isValidGridCoord(0, 0)).toBe(true);
        expect(gridSystem.isValidGridCoord(9, 9)).toBe(true);
    });

    it('should invalidate grid coordinates one step out of bounds', () => {
        expect(gridSystem.isValidGridCoord(-1, 0)).toBe(false);
        expect(gridSystem.isValidGridCoord(0, -1)).toBe(false);
        expect(gridSystem.isValidGridCoord(10, 0)).toBe(false);
        expect(gridSystem.isValidGridCoord(0, 10)).toBe(false);
    });

    it('should clamp grid coordinates', () => {
        expect(gridSystem.clampGridCoord(-1, -1)).toEqual({ x: 0, y: 0 });
        expect(gridSystem.clampGridCoord(10, 10)).toEqual({ x: 9, y: 9 });
        expect(gridSystem.clampGridCoord(5, 5)).toEqual({ x: 5, y: 5 });
    });

    it('should correctly generate and parse grid keys', () => {
        const key = gridSystem.getGridKey(3, 4);
        expect(gridSystem.parseGridKey(key)).toEqual({ x: 3, y: 4 });
        const negativeKey = gridSystem.getGridKey(-1, -2);
        expect(gridSystem.parseGridKey(negativeKey)).toEqual({ x: -1, y: -2 });
    });

    it('should correctly get grid rectangle excluding out-of-bounds cells', () => {
        const rect = gridSystem.getGridRect(0, 0, 10, 10);
        expect(rect.length).toBe(100);
        // Only the 5x5 block at (0..4, 0..4) lies inside the 10x10 grid
        const outOfBoundsRect = gridSystem.getGridRect(-5, -5, 10, 10);
        expect(outOfBoundsRect.length).toBe(25);
    });

    it('should correctly get grid circle boundary (radius=0 â†’ just center if valid)', () => {
        const circle = gridSystem.getGridCircle(0, 0, 0);
        expect(circle.length).toBe(1);
        expect(circle[0]).toEqual({ x: 0, y: 0 });
        const invalidCircle = gridSystem.getGridCircle(10, 10, 0);
        expect(invalidCircle.length).toBe(0);
    });

    it('should correctly calculate grid distance', () => {
        expect(gridSystem.gridDistance(0, 0, 0, 0)).toBe(0);
        expect(gridSystem.gridDistance(0, 0, 1, 1)).toBeCloseTo(Math.sqrt(2));
        expect(gridSystem.gridDistance(0, 0, 9, 9)).toBeCloseTo(Math.sqrt(162));
    });

    it('should return defensive copy of bounds from getConfig', () => {
        const config = gridSystem.getConfig();
        expect(config.bounds).toEqual({ minX: 0, minY: 0, maxX: 9, maxY: 9 });
        config.bounds.minX = -10;
        expect(gridSystem.getConfig().bounds.minX).toBe(0);
    });
});
