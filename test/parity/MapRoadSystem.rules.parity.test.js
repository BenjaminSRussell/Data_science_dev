/**
 * Parity: MapRoadSystem offset and intersection rules (item 8). widthOffsets and the
 * intersection class now come from Rust/WASM. The live static widthOffsets and the live
 * getIntersectionType must match the frozen JS over every road width used by the game and a
 * seeded set of road pairs, including the ends that touch the crossing.
 */
import { describe, it, expect } from 'vitest';
import { MapRoadSystem } from '../../src/js/game/MapRoadSystem.js';
import { referenceWidthOffsets, referenceIntersectionType } from './reference/MapRoadRules.js';

describe('MapRoadSystem rules parity', () => {
    it('widthOffsets matches the frozen JS over widths, including bad input', () => {
        const widths = [0, 0.5, 1, 1.9, 2, 2.9, 3, 4, 5, NaN, undefined, -2, '3'];
        for (const w of widths) {
            expect(MapRoadSystem.widthOffsets(w)).toEqual(referenceWidthOffsets(w));
        }
    });

    it('getIntersectionType matches the frozen JS over seeded road pairs', () => {
        const sys = new MapRoadSystem({ gridWidth: 4, gridHeight: 4, getGridKey: (x, y) => `${x},${y}` });
        let a = 808;
        for (let i = 0; i < 2000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const r = () => { a = (a * 1103515245 + 12345) >>> 0; return (a >>> 5) % 12; };
            const hRoad = { direction: 'horizontal', position: r(), start: r(), end: r() };
            const vRoad = { direction: 'vertical', position: r(), start: r(), end: r() };
            const hx0 = Math.min(hRoad.start, hRoad.end);
            const hx1 = Math.max(hRoad.start, hRoad.end);
            const vy0 = Math.min(vRoad.start, vRoad.end);
            const vy1 = Math.max(vRoad.start, vRoad.end);
            const expected = referenceIntersectionType(hx0, hx1, hRoad.position, vRoad.position, vy0, vy1);
            expect(sys.getIntersectionType(hRoad, vRoad)).toBe(expected);
        }
    });
});
