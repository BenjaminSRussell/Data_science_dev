/**
 * Parity: MapGridSystem cell rules (item 7). Cell validity, the clamp and the circle test now
 * come from Rust/WASM. The live isValidGridCoord, clampGridCoord and getGridCircle must agree
 * with the frozen JS on integers, fractions, NaN, out-of-range values, and a seeded set of
 * centres and radii.
 */
import { describe, it, expect } from 'vitest';
import { MapGridSystem } from '../../src/js/game/MapGridSystem.js';
import { referenceIsValid, referenceClampCoord, referenceInCircle } from './reference/MapGridRules.js';

const VALUES = [-2, -0.5, 0, 0.5, 1, 4.999, 5, 5.5, 6, 9, 9.5, 10, NaN, Infinity];

describe('MapGridSystem cell rules parity', () => {
    it('isValidGridCoord matches the frozen JS over edge values', () => {
        const grid = new MapGridSystem({ gridWidth: 6, gridHeight: 6 });
        const { minX, maxX, minY, maxY } = grid.bounds;
        for (const x of VALUES) {
            for (const y of VALUES) {
                expect(grid.isValidGridCoord(x, y)).toBe(referenceIsValid(x, y, minX, maxX, minY, maxY));
            }
        }
    });

    it('clampGridCoord matches the frozen JS over edge values', () => {
        const grid = new MapGridSystem({ gridWidth: 6, gridHeight: 6 });
        for (const v of VALUES) {
            expect(grid.clampGridCoord(v, v).x).toBe(referenceClampCoord(v, 0, 5));
            expect(grid.clampGridCoord(v, v).y).toBe(referenceClampCoord(v, 0, 5));
        }
    });

    it('getGridCircle returns the same tiles as the frozen circle test over seeded centres', () => {
        let a = 707;
        for (let i = 0; i < 300; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const size = 4 + (a % 9);
            const grid = new MapGridSystem({ gridWidth: size, gridHeight: size });
            const cx = (a >>> 4) % size;
            const cy = (a >>> 8) % size;
            const r = (a >>> 12) % 5;
            const expected = [];
            for (let y = cy - r; y <= cy + r; y++) {
                for (let x = cx - r; x <= cx + r; x++) {
                    if (grid.isValidGridCoord(x, y) && referenceInCircle(cx, cy, r, x, y)) expected.push({ x, y });
                }
            }
            expect(grid.getGridCircle(cx, cy, r)).toEqual(expected);
        }
    });
});
