/**
 * Parity: CompanyManagementSystem.getEmployeeWorkStatus progress (#3050). The
 * frozen reference is the original JS; the live method computes the percent
 * progress in Rust (companyTaskProgress) and keeps the day count, the
 * productivity lookup and the Number() coercions in JS. Seeded employees and
 * tasks, including missing, zero, negative, non-finite and string fields, must
 * give the same status object.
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

const DAYS = [undefined, null, 0, 1, 3, 10, 40, '12', NaN, Infinity];
const ASSIGNED = [undefined, null, -4, 0, 2, 9, 30, '5', NaN, Infinity];
const DIFFICULTY = [undefined, null, -3, 0, 0.5, 1, 2, 7, '3', NaN, Infinity];
const PRODUCTIVITY = [undefined, null, 0, 5, 40, 90, 250, NaN, Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

function statusFor(System, gs, employee) {
    const sys = new System(gs);
    sys.playerCompany = { skillPoints: 0 };
    sys.employees = [employee];
    return sys.getEmployeeWorkStatus(employee.id);
}

describe('CompanyManagementSystem.getEmployeeWorkStatus progress parity', () => {
    it('returns the same status as the original JS across 400 seeded employees and tasks', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 13 + 5);
            const gs = { timeManager: { totalDays: r() < 0.1 ? undefined : pick(r, DAYS) } };
            const employee = {
                id: 'e1',
                name: 'Ada',
                productivity: r() < 0.8 ? r() * 150 : pick(r, PRODUCTIVITY),
                satisfaction: r() < 0.7 ? r() * 120 : pick(r, [undefined, null, NaN, 0, 50, 100]),
                currentTask: {
                    name: 'Dashboard',
                    assigned: r() < 0.8 ? Math.floor(r() * 40) : pick(r, ASSIGNED),
                    difficulty: r() < 0.8 ? r() * 9 : pick(r, DIFFICULTY)
                }
            };
            expect(statusFor(LiveCompany, gs, employee)).toStrictEqual(statusFor(RefCompany, gs, employee));
        }
    });

    it('idle employees and missing employees are unchanged', () => {
        const gs = { timeManager: { totalDays: 10 } };
        const idle = { id: 'e2', name: 'Bo', productivity: 5, satisfaction: 50, currentTask: null };
        expect(statusFor(LiveCompany, gs, idle)).toStrictEqual(statusFor(RefCompany, gs, idle));
        const live = new LiveCompany(gs);
        live.employees = [];
        expect(live.getEmployeeWorkStatus('missing')).toBeNull();
    });
});
