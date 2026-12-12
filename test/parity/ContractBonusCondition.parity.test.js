/**
 * Parity: ContractSystem.checkBonusCondition. The original switch decided
 * perfect_quality (achieved, or quality at/above the bar), skill_requirement
 * (stat at/above the value, only with characterStats) and reputation_threshold,
 * and never met early_completion or unknown types. contractBonusConditionMet
 * must give the same answer for seeded inputs.
 */
import { describe, it, expect } from 'vitest';
import { contractBonusConditionMet } from '../../src/js/wasm/core.js';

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

const TYPES = ['perfect_quality', 'skill_requirement', 'reputation_threshold', 'early_completion', 'other', undefined];
const VALUES = [undefined, null, 0, -0, 50, 60, 100, NaN, Infinity, '60', '', -5, 2.5];
const QUALITY = [undefined, 0, 99.9, 100, 150, NaN, Infinity, '100'];
const SKILL = [undefined, 10, NaN, 40, 0, -1];
const REP = [undefined, 0, 50, 60, NaN, '70', -3];

// The original checks, written out from ContractSystem.checkBonusCondition
function original(cond, quality, stats, rep, gameReputation) {
    switch (cond.type) {
        case 'perfect_quality': {
            if (cond.achieved) return true;
            const q = Number(quality);
            const bar = Number(cond.value);
            const effBar = Number.isNaN(bar) || bar === 0 ? 100 : bar;
            return Number.isFinite(q) && q >= effBar;
        }
        case 'skill_requirement': {
            if (!stats) return false;
            const skill = stats.getStat?.(cond.skill);
            return Number(skill) >= (Number(cond.value) || 0);
        }
        case 'reputation_threshold':
            return Number(gameReputation || 0) >= (Number(cond.value) || 0);
        default:
            return false;
    }
}

describe('contract bonus condition parity (original switch vs Rust)', () => {
    it('matches the original checks for 2000 seeded conditions', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const type = pick(TYPES);
            const cond = {
                type,
                value: pick(VALUES),
                achieved: r() < 0.3,
                skill: 'Statistics'
            };
            const quality = pick(QUALITY);
            const skillRaw = pick(SKILL);
            const stats = r() < 0.5 ? { getStat: () => skillRaw } : null;
            const gameReputation = pick(REP);
            const expected = original(cond, quality, stats, null, gameReputation);

            // Mirror the JS caller: skill is read only for skill conditions
            const isSkill = cond.type === 'skill_requirement';
            const got = contractBonusConditionMet({
                kind: String(cond.type),
                value: Number(cond.value),
                achieved: Boolean(cond.achieved),
                quality: Number(quality),
                skillValue: isSkill && stats ? Number(stats.getStat(cond.skill)) : NaN,
                hasSkillStats: isSkill && Boolean(stats),
                reputation: Number(gameReputation || 0)
            });
            expect(got, `seed ${seed} ${String(type)} value=${String(cond.value)} quality=${String(quality)} rep=${String(gameReputation)}`)
                .toBe(expected);
        }
    });
});
