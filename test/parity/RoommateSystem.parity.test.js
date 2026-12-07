/**
 * Parity: RoommateSystem.splitRent and playerRentShare. The frozen reference is
 * the original JS; the live module computes the shares in Rust
 * (roommateRentSplit). Totals and splits include missing, NaN, negative,
 * string, out-of-range and infinite values. Results and the roommate's
 * rentContribution write must match exactly (Object.is via toStrictEqual).
 */
import { describe, it, expect } from 'vitest';
import { RoommateSystem as RefSystem } from './reference/RoommateSystem.js';
import { RoommateSystem as LiveSystem } from '../../src/js/game/social/RoommateSystem.js';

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

const TOTALS = [undefined, null, NaN, -50, 0, 0.5, 33.33, 1200, '800', 'x', Infinity, 1e9];
const SPLITS = [undefined, null, NaN, -1, 0, 0.25, 0.5, 0.75, 1, 2, '0.3', Infinity];

describe('RoommateSystem rent split parity', () => {
    it('splitRent matches the original JS for every fixed total and split', () => {
        for (const rentSplit of SPLITS) {
            for (const total of TOTALS) {
                const ref = new RefSystem({});
                const live = new LiveSystem({});
                ref.rentSplit = rentSplit;
                live.rentSplit = rentSplit;
                expect(live.splitRent(total)).toStrictEqual(ref.splitRent(total));
            }
        }
    });

    it('playerRentShare matches the original JS across 400 seeded cases', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 11 + 5);
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            const split = r() < 0.1 ? SPLITS[Math.floor(r() * SPLITS.length)] : r() * 1.2 - 0.1;
            const total = r() < 0.1 ? TOTALS[Math.floor(r() * TOTALS.length)] : Math.floor(r() * 5000) / 3;
            ref.rentSplit = split;
            live.rentSplit = split;
            if (r() < 0.2) {
                ref.roommate = null;
                live.roommate = null;
            }
            expect(live.playerRentShare(total)).toStrictEqual(ref.playerRentShare(total));
            expect(live.roommate).toStrictEqual(ref.roommate);
        }
    });
});
