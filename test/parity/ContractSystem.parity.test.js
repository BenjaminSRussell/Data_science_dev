/**
 * Parity: the original ContractSystem (frozen in reference/) and the
 * Rust-backed class run the same random work ticks and completions on the
 * same contracts. Return values, completed-contract records and the game
 * state (money, reputation) must match exactly after each step. Inputs cover
 * missing, NaN and fractional progress and time values, early and late
 * deadlines, and difficulties that floor to different reputation amounts.
 * Date.now is pinned so the completion timestamp is comparable.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as ref from './reference/ContractSystem.js';
import * as rust from '../../src/js/game/contracts/ContractSystem.js';

afterEach(() => { vi.restoreAllMocks(); });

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

const PROGRESS = [undefined, null, NaN, -2, 0, 1.5, 4, 9.99, 10, 12, 250];
const TIME = [undefined, 0, NaN, 1, 2.5, 5, 10, 40, '6'];
const AMOUNT = [undefined, null, NaN, -4, 0, 0.5, 1, 3, 7.25, 50, 1e6, '2'];
const PAY = [undefined, 0, 80, 250, 1200.5, '300'];
const DEADLINE = [undefined, NaN, Infinity, 0, 3, 8, 15, 40, '12'];
const DIFF = [undefined, 0, 1, 2.5, 3.9, 7, NaN];
const DAYS = [undefined, 0, 1, 4, 9, 20, 'x'];

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 4 + Math.floor(r() * 20);
    for (let i = 0; i < n; i++) {
        const k = r();
        const contract = {
            id: 'c1',
            category: 'OTHER',
            progress: pick(PROGRESS),
            timeRequired: pick(TIME),
            basePay: pick(PAY),
            deadlineDay: pick(DEADLINE),
            difficulty: pick(DIFF),
            bonusConditions: []
        };
        if (k < 0.45) steps.push({ op: 'work', contract, amount: pick(AMOUNT), day: pick(DAYS) });
        else steps.push({ op: 'complete', contract, day: pick(DAYS) });
    }
    return steps;
}

function run(mod, steps) {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1234567);
    const out = [];
    const gs = { money: 0, reputation: 0, timeManager: { totalDays: 1 } };
    const sys = new mod.ContractSystem(gs);
    for (const s of steps) {
        gs.timeManager.totalDays = s.day;
        sys.activeContracts = [{ ...s.contract, id: 'c1' }];
        sys.completedContracts = sys.completedContracts || [];
        if (s.op === 'work') {
            out.push(sys.workOnContract('c1', s.amount));
        } else {
            out.push(sys.completeContract('c1'));
        }
        out.push({ active: sys.activeContracts, completed: sys.completedContracts, money: gs.money, rep: gs.reputation });
    }
    now.mockRestore();
    return out;
}

describe('ContractSystem parity (Rust rules vs original JS)', () => {
    it('same results and state for 2000 random sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });
});
