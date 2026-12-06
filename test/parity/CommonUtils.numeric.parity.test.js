/**
 * Parity: CommonUtils clamp, lerp, mapRange and formatDuration. The frozen
 * reference and the Rust-backed class must agree on seeded random inputs,
 * including NaN, infinities, negative zero, fractions, huge values and numeric
 * strings. formatPercent is not ported (toFixed rounding) and not compared.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/CommonUtils.js';
import { CommonUtils as rust } from '../../src/js/utils/CommonUtils.js';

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

const NUMS = [
    undefined, null, NaN, Infinity, -Infinity, -0, 0, 0.5, -0.25, 1, -1,
    2.5, 7, 59.999, 60, 999, 1000, 1500, 3600000, 86400000, 1e12, '12', ''
];
// lerp and mapRange add a string operand to a number in the original JS, so a
// string start/outMin concatenates ('12' + 0 is '120'). The Rust port is
// numeric, so string inputs are a declared deviation (see
// DECISIONS_FOR_REVIEW.md) and are left out of the lerp/mapRange comparisons.
const NUMERIC = NUMS.filter(x => typeof x !== 'string');

function pick(r, xs) { return xs[Math.floor(r() * xs.length)]; }

describe('CommonUtils numeric parity (Rust rules vs original JS)', () => {
    it('clamp, lerp and mapRange agree for 2000 seeded inputs', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const a = pick(r, NUMS), b = pick(r, NUMS), c = pick(r, NUMS), d = pick(r, NUMS), e = pick(r, NUMS);
            expect(rust.clamp(a, b, c), `clamp ${seed}`).toStrictEqual(ref.CommonUtils.clamp(a, b, c));
            const l1 = pick(r, NUMERIC), l2 = pick(r, NUMERIC), l3 = pick(r, NUMERIC);
            expect(rust.lerp(l1, l2, l3), `lerp ${seed}`).toStrictEqual(ref.CommonUtils.lerp(l1, l2, l3));
            const m = pick(r, NUMERIC), n = pick(r, NUMERIC), o = pick(r, NUMERIC), p = pick(r, NUMERIC), q = pick(r, NUMERIC);
            expect(rust.mapRange(m, n, o, p, q), `mapRange ${seed}`).toStrictEqual(ref.CommonUtils.mapRange(m, n, o, p, q));
        }
    });

    it('formatDuration agrees for 2000 seeded durations', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed + 7000);
            const roll = r();
            const ms = roll < 0.3
                ? pick(r, NUMS)
                : (r() < 0.5 ? -1 : 1) * Math.floor(r() * 1e4) * pick(r, [1, 10, 1000, 60000, 3600000, 86400000]);
            expect(rust.formatDuration(ms), `formatDuration ${seed} ${ms}`).toBe(ref.CommonUtils.formatDuration(ms));
        }
    });
});
