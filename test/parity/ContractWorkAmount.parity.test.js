/**
 * Parity: the work amount in ContractSystem.workOnContract. The original
 * inline rule clamps work to >= 0, scales data-cleaning work by the stage
 * multiplier, and wastes it by CLEANING_BUG_WASTE when the rng roll is under
 * the bug chance. contractWorkAmount must match for seeded inputs, with and
 * without an rng.
 */
import { describe, it, expect } from 'vitest';
import { contractWorkAmount } from '../../src/js/wasm/core.js';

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

const WORK = [undefined, null, '', '5', -3, NaN, 0, 0.5, 10, 1e6, Infinity, -Infinity, 'abc'];
const STAGE = [1, 1.25, 2, 0.5, 0];
const CHANCE = [0, 0.05, 0.3, 1];
const CLEANING_BUG_WASTE = 0.5; // the original LibraryEffects value

describe('contract work amount parity (original inline rule vs Rust)', () => {
    it('matches the original rule for 2000 seeded ticks', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const work = WORK[Math.floor(r() * WORK.length)];
            const isCleaning = r() < 0.5;
            const hasRng = r() < 0.5;
            const stage = STAGE[Math.floor(r() * STAGE.length)];
            const chance = CHANCE[Math.floor(r() * CHANCE.length)];
            const roll = r();

            // Original rule: rng is only called for cleaning contracts
            let amount = Math.max(0, Number(work) || 0);
            let bugged = false;
            if (isCleaning) {
                amount *= stage;
                if (hasRng && roll < chance) {
                    amount *= CLEANING_BUG_WASTE;
                    bugged = true;
                }
            }

            const got = contractWorkAmount(
                Number(work),
                isCleaning,
                isCleaning ? stage : 1,
                hasRng && isCleaning ? chance : 0,
                hasRng && isCleaning ? roll : NaN
            );
            expect(got.amount, `seed ${seed} amount`).toStrictEqual(amount);
            expect(got.bugged, `seed ${seed} bugged`).toBe(bugged);
        }
    });
});
