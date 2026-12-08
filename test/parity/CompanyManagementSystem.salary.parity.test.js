/**
 * Parity: CompanyManagementSystem.calculateSalary (#3053). The frozen reference is
 * the original JS; the live method sums the skill and experience pay in Rust
 * (companyHireSalary) and keeps the per-skill and experience coercions in JS.
 * Seeded candidates with missing, NaN, negative, string and large skill and
 * experience values must give the same salary compared with Object.is.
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

const LEVELS = [undefined, null, NaN, -3, 0, 1, 4, 9, 10, '5', 'x', Infinity];
const EXPERIENCE = [undefined, null, NaN, -2, 0, 1, 3.5, 12, '4', Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('CompanyManagementSystem.calculateSalary parity', () => {
    it('matches the original JS across 400 seeded candidates and edge fields', () => {
        const ref = new RefCompany({});
        const live = new LiveCompany({});
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 29 + 3);
            const skills = {};
            for (const skill of live.skills) {
                skills[skill] = r() < 0.7 ? Math.floor(r() * 11) : pick(r, LEVELS);
            }
            const candidate = {
                name: 'Cand',
                skills,
                experience: r() < 0.7 ? Math.floor(r() * 20) : pick(r, EXPERIENCE)
            };
            expect(Object.is(live.calculateSalary(candidate), ref.calculateSalary(candidate))).toBe(true);
        }
        for (const c of [null, undefined, {}, { name: 'x' }, { skills: null, experience: 3 }]) {
            expect(Object.is(live.calculateSalary(c), ref.calculateSalary(c))).toBe(true);
        }
    });
});
