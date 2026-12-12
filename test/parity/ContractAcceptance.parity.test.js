/**
 * Parity: the original ContractSystem (frozen in reference/) and the
 * Rust-backed class run the same random bonus-condition checks and contract
 * acceptances. Results, available/active lists and the reason text must
 * match exactly. Inputs cover missing, NaN, zero and string values for
 * reputation, stat values, quality bars and required levels.
 * Date.now is pinned so the acceptance timestamp is comparable.
 */
import { describe, it, expect, vi } from 'vitest';
import * as ref from './reference/ContractSystem.js';
import * as rust from '../../src/js/game/contracts/ContractSystem.js';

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

const VALUES = [undefined, null, NaN, -3, 0, 4, 5, 9.5, 10, 65, 100, 150, '6'];
const TYPES = ['perfect_quality', 'skill_requirement', 'reputation_threshold', 'early_completion', 'bogus'];
const QUALITY = [undefined, NaN, Infinity, 0, 64, 65, 99.9, 100, 120, '90'];
const STATS = ['luck', 'focus', 'missing'];

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 4 + Math.floor(r() * 16);
    for (let i = 0; i < n; i++) {
        if (r() < 0.5) {
            steps.push({
                op: 'bonus',
                type: pick(TYPES),
                achieved: pick([undefined, false, true]),
                value: pick(VALUES),
                skill: pick(STATS),
                quality: pick(QUALITY),
                reputation: pick(VALUES),
                skillValue: pick(VALUES),
                hasCharacterStats: r() < 0.8
            });
        } else {
            steps.push({
                op: 'accept',
                reputation: pick(VALUES),
                reqReputation: pick(VALUES),
                reqStat: pick(VALUES),
                stat: pick(STATS),
                statValue: pick(VALUES),
                hasStats: r() < 0.8,
                timeRequired: pick(VALUES),
                day: pick([1, 3, 9, 20])
            });
        }
    }
    return steps;
}

function run(mod, steps) {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1234567);
    const out = [];
    for (const s of steps) {
        const gs = {
            reputation: s.reputation,
            timeManager: { totalDays: s.op === 'accept' ? s.day : 1 },
            money: 0
        };
        if (s.op === 'bonus' ? s.hasCharacterStats : s.hasStats !== false) {
            gs.characterStats = {
                getStat: id => (id === (s.op === 'bonus' ? s.skill : s.stat) ? (s.op === 'bonus' ? s.skillValue : s.statValue) : undefined)
            };
        }
        const sys = new mod.ContractSystem(gs);
        if (s.op === 'bonus') {
            const cond = { type: s.type, achieved: s.achieved, value: s.value, skill: s.skill };
            out.push(sys.checkBonusCondition(cond, { quality: s.quality }));
        } else {
            const contract = {
                id: 'c1',
                category: 'OTHER',
                basePay: 100,
                difficulty: 1,
                timeRequired: s.timeRequired,
                progress: 0,
                requirements: { reputation: s.reqReputation, stats: { [s.stat]: s.reqStat } },
                bonusConditions: []
            };
            sys.availableContracts = [contract];
            sys.activeContracts = [];
            out.push(sys.acceptContract('c1'));
            out.push({ available: sys.availableContracts, active: sys.activeContracts });
        }
    }
    now.mockRestore();
    return out;
}

describe('ContractSystem acceptance and bonus parity (Rust rules vs original JS)', () => {
    it('same results for 2000 random sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });
});
