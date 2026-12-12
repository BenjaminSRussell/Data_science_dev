/**
 * Parity: random sequences of bank operations on random game states, run
 * through the original JS BankSystem (frozen in reference/) and the
 * Rust/WASM-backed one. Return values and the whole game state afterwards
 * (transaction history included, minus wall-clock dates) must be identical.
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/BankSystem.js';
import * as rust from '../../src/js/game/BankSystem.js';

// Deterministic PRNG so failures reproduce (mulberry32)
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

const pick = (r, xs) => xs[Math.floor(r() * xs.length)];

// Numbers the game really stores, plus the null/undefined/NaN a corrupt or
// old save can hold. (Strings are not generated: see the PR's NOT verified list.)
function num(r, scale) {
    const k = r();
    if (k < 0.04) return undefined;
    if (k < 0.07) return null;
    if (k < 0.09) return NaN;
    if (k < 0.15) return 0;
    if (k < 0.2) return -Math.floor(r() * scale);
    if (k < 0.7) return Math.floor(r() * scale);
    return Math.round(r() * scale * 100) / 100;
}

function randomState(r) {
    const state = { money: num(r, 20000), reputation: num(r, 60) };
    if (r() < 0.05) state.timeManager = { totalDays: Math.floor(r() * 400) };
    const k = r();
    if (k < 0.05) return state; // constructor creates the default bank
    if (k < 0.08) {
        state.bank = null;
        return state;
    }
    const bank = {
        savings: num(r, 10000),
        loan: r() < 0.4 ? 0 : num(r, 8000),
        loanInterestRate: pick(r, [0.1, 0.05, 0.123, 0, undefined]),
        savingsInterestRate: pick(r, [0.005, 0.01, 0.0333, undefined]),
        creditScore: pick(r, [500, 300, 850, 640, 299, 900, undefined, null, NaN, 712.5]),
        transactionHistory: r() < 0.1 ? undefined : []
    };
    if (r() < 0.5) bank.repaidThisWeek = r() < 0.5;
    if (r() < 0.5) bank.missedWeeks = pick(r, [0, 1, 2, 3, 4, 7, undefined, null]);
    if (r() < 0.3) bank.defaulted = r() < 0.5;
    state.bank = bank;
    return state;
}

function randomAmount(r) {
    const k = r();
    if (k < 0.03) return Infinity;
    if (k < 0.05) return NaN;
    if (k < 0.07) return '50';
    if (k < 0.08) return undefined;
    if (k < 0.12) return 0;
    if (k < 0.16) return -Math.floor(r() * 500);
    if (k < 0.8) return Math.floor(r() * 3000) + 1;
    return Math.round(r() * 300000) / 100;
}

const OPS = ['deposit', 'withdraw', 'takeLoan', 'repayLoan', 'processWeeklyInterest', 'calculateMaxLoan', 'getAvailableCredit', 'adjustCreditScore', 'logTransaction', 'dropBank'];

function randomOps(r) {
    return Array.from({ length: 1 + Math.floor(r() * 14) }, () => {
        const op = r() < 0.02 ? 'dropBank' : pick(r, OPS.slice(0, -1));
        if (op === 'adjustCreditScore') return [op, pick(r, [-10, -100, 5, 25, 600, -600])];
        if (op === 'logTransaction') return [op, pick(r, ['Deposit', 'Loan Taken']), Math.floor(r() * 100)];
        return [op, randomAmount(r)];
    });
}

function run(mod, state, ops) {
    const bank = new mod.BankSystem(state);
    const results = ops.map(([op, ...args]) => {
        if (op === 'dropBank') {
            state.bank = null;
            return null;
        }
        return bank[op](...args);
    });
    return { results, state };
}

// Wall-clock dates differ between the two runs; everything else must match
function withoutDates(state) {
    const s = structuredClone(state);
    for (const t of s.bank?.transactionHistory || []) delete t.date;
    return s;
}

describe('BankSystem parity (JS original vs Rust/WASM)', () => {
    it('exports the same constants', () => {
        for (const k of ['CREDIT_SCORE_MIN', 'CREDIT_SCORE_MAX', 'DEFAULT_CREDIT_SCORE', 'DEFAULT_AFTER_WEEKS']) {
            expect(rust[k], k).toBe(js[k]);
        }
    });

    it('random operation sequences on random states', () => {
        const r = prng(42);
        for (let i = 0; i < 2000; i++) {
            const state = randomState(r);
            const ops = randomOps(r);
            const a = run(js, structuredClone(state), ops);
            const b = run(rust, structuredClone(state), ops);
            const label = JSON.stringify({ i, state, ops });
            expect(b.results, label).toEqual(a.results);
            expect(withoutDates(b.state), label).toEqual(withoutDates(a.state));
        }
    });

    it('a long game: weekly interest and missed payments into default', () => {
        const r = prng(7);
        for (let g = 0; g < 50; g++) {
            const state = { money: 5000, reputation: 10, bank: null };
            const ops = [['takeLoan', 1000 + Math.floor(r() * 1000)]];
            for (let w = 0; w < 30; w++) {
                ops.push(['processWeeklyInterest']);
                if (r() < 0.3) ops.push(['repayLoan', Math.floor(r() * 400)]);
                if (r() < 0.3) ops.push(['deposit', Math.floor(r() * 300)]);
            }
            const a = run(js, structuredClone(state), ops);
            const b = run(rust, structuredClone(state), ops);
            expect(b.results).toEqual(a.results);
            expect(withoutDates(b.state)).toEqual(withoutDates(a.state));
        }
    });
});
