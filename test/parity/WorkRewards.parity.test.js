/**
 * Parity: the original workRewards.js (frozen in reference/) and the Rust-backed
 * wrapper must give the same return value and the same gameState after every
 * grant: same values, and the same keys present (unchanged fields are not
 * written). Inputs cover missing, NaN, null, string, infinite and negative values.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/workRewards.js';
import * as rust from '../../src/js/game/work/workRewards.js';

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

const VALS = [undefined, null, NaN, 0, -0, 1, -1, 0.5, 49.99, 100, -100, 1e9, Infinity, -Infinity, '25', '', 'x', true];

describe('workRewards parity (Rust rules vs original JS)', () => {
    it('same return value and gameState for 5000 random grants', () => {
        for (let seed = 1; seed <= 5000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const keys = ['money', 'weeklyIncome', 'totalEarned', 'reputation'];
            const base = {};
            for (const k of keys) if (r() < 0.8) base[k] = pick(VALS);
            const grants = [];
            const n = 1 + Math.floor(r() * 4);
            for (let i = 0; i < n; i++) {
                const reward = {};
                if (r() < 0.9) reward.money = pick(VALS);
                if (r() < 0.9) reward.reputation = pick(VALS);
                grants.push(r() < 0.05 ? undefined : reward);
            }
            const gsRef = { ...base };
            const gsRust = { ...base };
            for (const g of grants) {
                const want = ref.grantWorkReward(gsRef, g);
                const got = rust.grantWorkReward(gsRust, g);
                expect(got, `seed ${seed} return`).toStrictEqual(want);
                expect(gsRust, `seed ${seed} state`).toStrictEqual(gsRef);
            }
        }
    });

    it('no gameState returns zeros for both', () => {
        expect(rust.grantWorkReward(null, { money: 5, reputation: 2 })).toStrictEqual(ref.grantWorkReward(null, { money: 5, reputation: 2 }));
        expect(rust.grantWorkReward(undefined)).toStrictEqual(ref.grantWorkReward(undefined));
    });
});
