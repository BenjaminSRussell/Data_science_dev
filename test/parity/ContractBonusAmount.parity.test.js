/**
 * Parity: the completeContract bonus amount. For each bonus condition the
 * frozen reference's validMultiplier decides whether the bonus is paid; when
 * it is, the amount must equal basePay * multiplier exactly. The Rust rule
 * (contractBonusAmount) must return 0 wherever the reference skips a bonus.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/ContractSystem.js';
import { contractBonusAmount } from '../../src/js/wasm/core.js';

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

const MULTS = [
    undefined, null, '', ' ', '0', '5', '5.0001', '-0', '2.5', 'abc', '  3 ',
    NaN, Infinity, -Infinity, -0, 0, 0.5, 1, 2.5, 4.999, 5, 5.0001, -1, true, false, '2'
];
const BASES = [0, -0, 1, 250, 1234.5, 1e9, NaN, Infinity, -40, undefined];

describe('contract bonus amount parity (reference skip rule vs Rust)', () => {
    it('matches the reference for 2000 seeded base/multiplier pairs', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const base = BASES[Math.floor(r() * BASES.length)];
            const mult = MULTS[Math.floor(r() * MULTS.length)];
            const valid = ref.ContractSystem.validMultiplier(mult);
            const b = Number(base) || 0;
            const expected = valid === null ? 0 : b * valid;
            // The JS loop only reaches the amount with a validated multiplier; a rejected one is passed as NaN
            expect(contractBonusAmount(b, valid === null ? NaN : valid), `seed ${seed} ${String(base)} ${String(mult)}`)
                .toStrictEqual(expected);
        }
    });
});
