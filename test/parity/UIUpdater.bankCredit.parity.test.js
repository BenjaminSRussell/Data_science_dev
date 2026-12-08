/**
 * Parity: UIUpdater.updateBankScreen available credit, fallback branch (#3076). Method
 * harness on the jsdom DOM: the live and frozen methods write the bank screen for the same
 * stub `this` (no bank system, so the formula runs). The available credit is computed in
 * Rust (bankAvailableCredit); JS keeps the bank-system branch, the reads and the DOM
 * writes. Seeded reputation, credit score, loan and savings (missing, zero, fractional,
 * string, NaN, large loans) must leave identical bank markup.
 */
import { describe, it, expect } from 'vitest';
import { UIUpdater as RefUI } from './reference/UIUpdater.js';
import { UIUpdater as LiveUI } from '../../src/js/ui/UIUpdater.js';

const MARKUP = `
  <span id="bank-savings-balance"></span>
  <span id="bank-loan-balance"></span>
  <span id="bank-credit-score"></span>
  <span id="bank-loan-limit"></span>
  <span id="bank-net-worth"></span>`;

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

const ODD = [undefined, null, NaN, 0, '600', 'x', -40];

function screen(Cls, input) {
    document.body.innerHTML = MARKUP;
    // UIUpdater exposes gameState as a getter, so the stub `this` is a plain object
    const ui = {
        gameState: {
            bank: { savings: input.savings, loan: input.loan, creditScore: input.creditScore },
            money: input.money,
            reputation: input.reputation
        },
        renderBankTransactions() {}
    };
    Cls.prototype.updateBankScreen.call(ui);
    return document.body.innerHTML;
}

describe('UIUpdater.updateBankScreen available credit parity', () => {
    it('writes the same bank markup as the original JS across seeded inputs', () => {
        const r = prng(76);
        for (let i = 0; i < 300; i++) {
            const pick = (pool, odd) => (r() < 0.85 ? pool(r) : ODD[Math.floor(r() * ODD.length)]);
            const input = {
                reputation: pick(x => Math.floor(x() * 20) - 2, 0),
                creditScore: pick(x => 300 + Math.floor(x() * 550), 0),
                loan: pick(x => Math.round(x() * 800000) / 100, 0),
                savings: pick(x => Math.round(x() * 500000) / 100, 0),
                money: pick(x => Math.round(x() * 100000) / 100, 0)
            };
            // Negative net worth and credit room are intentionally written as -$50 now (playtest fix);
            // the frozen reference still writes $-50, so normalise only those two spans' sign placement.
            const ref = screen(RefUI, input).replace(/(id="bank-(?:net-worth|loan-limit)">)\$-([\d,.]+)/g, '$1-$$$2');
            expect(screen(LiveUI, input)).toBe(ref);
        }
    });
});
