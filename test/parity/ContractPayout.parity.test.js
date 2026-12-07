/**
 * Parity: completeContract payout. The original loop paid basePay, then
 * basePay * multiplier for each met bonus (multiplier from the frozen
 * reference's validMultiplier), then the early bonus. The Rust contractPayout
 * must give the same total and the same per-condition amounts for seeded inputs.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/ContractSystem.js';
import { contractPayout } from '../../src/js/wasm/core.js';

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

const RAW_MULTS = [undefined, null, '', '2', 0, 0.5, 1, 2.5, 4.999, 5, 5.0001, -1, NaN, Infinity, 3.3, 1.75];
const BASES = [0, 1, 250, 1234.5, 99999.99, 1e9, 37];

describe('contract payout parity (original loop vs Rust contractPayout)', () => {
    it('matches the original loop for 2000 seeded contracts', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const base = BASES[Math.floor(r() * BASES.length)];
            const n = Math.floor(r() * 6);
            const multipliers = [];
            const met = [];
            // Only validated multipliers reach the payout, as in completeContract
            let expectedTotal = base;
            const expectedAmounts = [];
            for (let i = 0; i < n; i++) {
                const m = ref.ContractSystem.validMultiplier(RAW_MULTS[Math.floor(r() * RAW_MULTS.length)]);
                if (m === null) continue;
                const isMet = r() < 0.5 ? 1 : 0;
                multipliers.push(m);
                met.push(isMet);
                const amount = isMet ? base * m : 0;
                if (isMet) expectedTotal += amount;
                expectedAmounts.push(amount);
            }
            const early = r() < 0.5 ? 0 : Math.floor(r() * 500) + 0.25;
            expectedTotal += early;

            const got = contractPayout(base, new Float64Array(multipliers), new Uint8Array(met), early);
            expect(got.total, `seed ${seed} total`).toStrictEqual(expectedTotal);
            expect(Array.from(got.bonusAmounts), `seed ${seed} amounts`).toStrictEqual(expectedAmounts);
        }
    });
});
