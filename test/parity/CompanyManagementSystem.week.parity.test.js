/**
 * Parity: CompanyManagementSystem.processWeek (#3052). The frozen reference is the
 * original JS; the live method takes the satisfaction steps and the client
 * retainer arithmetic from Rust (companySatisfactionStep, companyRetainerRevenue)
 * and keeps the ?? 50 and || 0 defaults, the active-project check, the client
 * removal and the money update in JS. Three weeks of seeded companies, including
 * missing, NaN and out-of-range fields, must leave the same state and results.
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

const SATISFACTION = [undefined, null, NaN, 0, 4, 50, 100, 120, -30];
const BUDGET = [undefined, null, NaN, 0, 1000, 2500, 5000, -300];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

function world(System, seed) {
    const r = prng(seed);
    const gs = { money: 1000 + Math.floor(r() * 5000), timeManager: { totalDays: 10 } };
    const sys = new System(gs);
    const clients = [];
    const nClients = Math.floor(r() * 5);
    for (let i = 0; i < nClients; i++) {
        clients.push({
            id: `c${i}`,
            name: `Client${i}`,
            budget: r() < 0.7 ? Math.floor(r() * 9000) : pick(r, BUDGET),
            satisfaction: r() < 0.6 ? Math.floor(r() * 110) - 10 : pick(r, SATISFACTION)
        });
    }
    const projects = clients
        .filter(() => r() < 0.6)
        .map(c => ({ clientId: c.id, status: r() < 0.7 ? 'in_progress' : 'done' }));
    const employees = [];
    const nEmp = Math.floor(r() * 4);
    for (let i = 0; i < nEmp; i++) {
        employees.push({
            id: `e${i}`,
            name: `Emp${i}`,
            salary: Math.floor(r() * 4000),
            satisfaction: r() < 0.6 ? Math.floor(r() * 110) - 10 : pick(r, SATISFACTION),
            currentTask: r() < 0.5 ? { name: 'Task' } : null
        });
    }
    sys.playerCompany = { clients: clients.map(c => c.id), skillPoints: 0 };
    sys.clients = clients;
    sys.projects = projects;
    sys.employees = employees;
    return { sys, gs };
}

describe('CompanyManagementSystem.processWeek parity', () => {
    it('matches the original JS over three weeks across 300 seeded companies', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const ref = world(RefCompany, seed * 7 + 2);
            const live = world(LiveCompany, seed * 7 + 2);
            for (let week = 0; week < 3; week++) {
                const a = ref.sys.processWeek();
                const b = live.sys.processWeek();
                expect(b).toStrictEqual(a);
                expect(live.gs.money).toStrictEqual(ref.gs.money);
                expect(live.sys.employees).toStrictEqual(ref.sys.employees);
                expect(live.sys.clients).toStrictEqual(ref.sys.clients);
                expect(live.sys.playerCompany.clients).toStrictEqual(ref.sys.playerCompany.clients);
            }
        }
    });
});
