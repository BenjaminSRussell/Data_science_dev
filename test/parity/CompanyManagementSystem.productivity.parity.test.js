/**
 * Parity: CompanyManagementSystem.getEffectiveProductivity (#3051). The frozen
 * reference is the original JS; the live method multiplies in Rust
 * (companyEffectiveProductivity) and keeps the `|| 0` on productivity and the
 * finite-number default on satisfaction in JS. Seeded employees, including
 * missing, zero, non-finite, string and out-of-range fields, must give the same
 * productivity compared with Object.is.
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

const PRODUCTIVITY = [undefined, null, NaN, 0, -5, 1, 40, 250, Infinity, '12', 'x', true];
const SATISFACTION = [undefined, null, NaN, Infinity, '80', -20, 0, 50, 100, 140];

describe('CompanyManagementSystem.getEffectiveProductivity parity', () => {
    it('matches the original JS across 400 seeded employees and edge fields', () => {
        const ref = new RefCompany({});
        const live = new LiveCompany({});
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 19 + 1);
            const employee = {
                productivity: r() < 0.7 ? r() * 200 - 20 : PRODUCTIVITY[Math.floor(r() * PRODUCTIVITY.length)],
                satisfaction: r() < 0.7 ? r() * 160 - 20 : SATISFACTION[Math.floor(r() * SATISFACTION.length)]
            };
            expect(Object.is(live.getEffectiveProductivity(employee), ref.getEffectiveProductivity(employee))).toBe(true);
        }
        for (const p of PRODUCTIVITY) {
            for (const s of SATISFACTION) {
                const e = { productivity: p, satisfaction: s };
                expect(Object.is(live.getEffectiveProductivity(e), ref.getEffectiveProductivity(e))).toBe(true);
            }
        }
        expect(Object.is(live.getEffectiveProductivity(undefined), ref.getEffectiveProductivity(undefined))).toBe(true);
    });
});
