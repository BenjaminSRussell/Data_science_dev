/**
 * Parity: PositioningHelper.detectCoordinateSystem and PositioningVerifier.verifyLocations.
 * Grid detection, the 0-29 bounds and the same-cell conflict search now come from Rust/WASM
 * (crates/ds-core/src/positioning.rs). The frozen originals (reference/Positioning*.js) and
 * the live code must agree on seeded positions, including non-numbers, NaN, Infinity, -0,
 * negatives, fractional sub-cell positions, the 30 edge and repeated cells.
 */
import { describe, it, expect } from 'vitest';
import { PositioningHelper } from '../../src/js/utils/PositioningHelper.js';
import { PositioningVerifier } from '../../src/js/utils/PositioningVerifier.js';
import { PositioningHelper as RefHelper } from './reference/PositioningHelper.js';
import { PositioningVerifier as RefVerifier } from './reference/PositioningVerifier.js';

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

const SPECIAL = [undefined, null, NaN, Infinity, -Infinity, -0, 0, 29.999, 30, 30.0001, 31, -0.5, '5', true, {}, 100, 1e9];

function coord(r) {
    const u = r();
    if (u < 0.2) return SPECIAL[Math.floor(r() * SPECIAL.length)];
    if (u < 0.6) return Math.floor(r() * 34) - 2; // whole cells around the 0-29 grid
    return Math.round((r() * 36 - 3) * 100) / 100; // sub-cell positions
}

function position(r) {
    const u = r();
    if (u < 0.04) return undefined;
    if (u < 0.06) return null;
    if (u < 0.08) return { x: coord(r) };
    return { x: coord(r), y: coord(r) };
}

// verifyLocations: a few shared cells, so lists often put two locations in one cell
// (whole and sub-cell values, -0 against 0) and the conflict search really runs.
const HOT_CELLS = [[0, 0], [5, 7], [29, 29], [12, 3]];

function locationPosition(r) {
    if (r() < 0.35) {
        const [cx, cy] = HOT_CELLS[Math.floor(r() * HOT_CELLS.length)];
        const sub = () => (r() < 0.5 ? 0 : Math.round(r() * 99) / 100);
        const x = cx === 0 && r() < 0.3 ? -0 : cx + sub();
        return { x, y: cy + sub() };
    }
    return position(r);
}

const GRID_SIZES = [undefined, 30, 32, 10, 0, -1, NaN, '30', null, 29.5];

describe('Positioning parity', () => {
    it('detectCoordinateSystem matches the frozen JS', () => {
        const r = prng(1937);
        for (let i = 0; i < 4000; i++) {
            const pos = position(r);
            const gs = GRID_SIZES[Math.floor(r() * GRID_SIZES.length)];
            const args = gs === undefined ? [pos] : [pos, gs];
            expect(PositioningHelper.detectCoordinateSystem(...args))
                .toBe(RefHelper.detectCoordinateSystem(...args));
        }
    });

    it('verifyLocations matches the frozen JS over seeded location lists', async () => {
        const r = prng(2279);
        const live = new PositioningVerifier();
        const ref = new RefVerifier();
        let conflicts = 0;
        for (let i = 0; i < 600; i++) {
            const n = Math.floor(r() * 40);
            const locations = Array.from({ length: n }, (_, k) => ({ id: `loc-${k}`, position: locationPosition(r) }));
            const want = await ref.verifyLocations(locations);
            expect(await live.verifyLocations(locations)).toEqual(want);
            conflicts += want.conflicts.length;
        }
        // The seeded lists must exercise the conflict search, not only the classification.
        expect(conflicts).toBeGreaterThan(500);
    });
});
