/**
 * Parity: MapManager.slotsForRoute (playtest round 9). The slot count now comes from Rust/WASM
 * (mapSlotsForRoute). The frozen pre-port body and the live method must agree on every input
 * class: non-arrays, short paths, zero, negative, NaN, numeric strings, fractions and large counts.
 */
import { describe, it, expect } from 'vitest';
import { MapManagerSlotsReference } from './reference/MapManager.js';
import { MapManager } from '../../src/js/game/MapManager.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const FIXED_CASES = [
    [null, 10], [undefined, 10], ['ab', 10], [{ length: 5 }, 10],
    [[], 10], [[1], 10], [[1, 2], 0], [[1, 2], -4], [[1, 2], NaN],
    [[1, 2], '12'], [[1, 2], 'abc'], [[1, 2], null], [[1, 2], undefined],
    [[1, 2], 0.25], [[1, 2], 6], [[1, 2], 6.0001], [[1, 2], Infinity],
    [[1, 2, 3, 4], 1e9],
];

describe('MapManager.slotsForRoute parity', () => {
    it('matches the frozen JS on fixed edge inputs', () => {
        for (const [path, raw] of FIXED_CASES) {
            expect(MapManager.slotsForRoute(path, raw), `path=${String(path)} raw=${String(raw)}`)
                .toBe(MapManagerSlotsReference.slotsForRoute(path, raw));
        }
    });

    it('matches the frozen JS across seeded random routes', () => {
        const r = prng(9001);
        for (let i = 0; i < 2000; i++) {
            const len = Math.floor(r() * 6);
            const path = Array.from({ length: len }, (_, k) => k);
            const raw = r() < 0.1 ? Math.floor(r() * 3) - 1 : r() * 80;
            expect(MapManager.slotsForRoute(path, raw)).toBe(MapManagerSlotsReference.slotsForRoute(path, raw));
        }
    });

    it('charges one slot per six tiles, rounded up', () => {
        const path = [0, 1];
        expect(MapManager.slotsForRoute(path, 6)).toBe(1);
        expect(MapManager.slotsForRoute(path, 7)).toBe(2);
        expect(MapManager.slotsForRoute(path, 0.5)).toBe(1);
    });
});
