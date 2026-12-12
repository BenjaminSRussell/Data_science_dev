/**
 * Parity: CompanyManagementSystem.calculateProductivity (#3054). The frozen
 * reference is the original JS; the live method computes the candidate's average
 * skill, the skill-point bonus and the clamp in Rust (companyHireProductivity) and
 * keeps the per-skill coercions and the skill-point read in JS. Seeded candidates
 * and companies with missing, NaN, negative, string and large fields, and a
 * company with no playerCompany, must give the same productivity (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { CompanyManagementSystem as RefCompany } from './reference/CompanyManagementSystem.js';
import { CompanyManagementSystem as LiveCompany } from '../../src/js/game/company/CompanyManagementSystem.js';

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

const LEVELS = [undefined, null, NaN, -3, 0, 1, 4, 9, 10, 100, '5', 'x', Infinity];
const POINTS = [undefined, null, NaN, -4, 0, 1, 6, 16, 300, '3', Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('CompanyManagementSystem.calculateProductivity parity', () => {
    it('matches the original JS across 400 seeded candidates and companies', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 31 + 7);
            const ref = new RefCompany({});
            const live = new LiveCompany({});
            const skills = {};
            for (const skill of live.skills) {
                skills[skill] = r() < 0.7 ? Math.floor(r() * 11) : pick(r, LEVELS);
            }
            const candidate = { name: 'Cand', skills };
            const company = r() < 0.15 ? null : { skillPoints: r() < 0.7 ? Math.floor(r() * 30) : pick(r, POINTS) };
            ref.playerCompany = company && { ...company };
            live.playerCompany = company && { ...company };
            expect(Object.is(live.calculateProductivity(candidate), ref.calculateProductivity(candidate))).toBe(true);
        }
        const ref = new RefCompany({});
        const live = new LiveCompany({});
        for (const c of [null, undefined, {}, { skills: null }]) {
            expect(Object.is(live.calculateProductivity(c), ref.calculateProductivity(c))).toBe(true);
        }
    });
});
