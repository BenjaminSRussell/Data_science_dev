/**
 * Parity: InvestmentEcommerceSystem.getPortfolioSummary profit percent (#3068). The
 * frozen reference is the original JS; the live method takes the rounded margin from
 * Rust (portfolioProfitPercent). JS keeps the holdings valuation and the profit
 * subtraction. Seeded holdings and initial investments (zero, negative, NaN, string and
 * missing investments) must give the same summary (toStrictEqual).
 */
import { describe, it, expect } from 'vitest';
import { InvestmentEcommerceSystem as RefInv } from './reference/InvestmentEcommerceSystem.js';
import { InvestmentEcommerceSystem as LiveInv } from '../../src/js/game/InvestmentEcommerceSystem.js';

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

const INVESTED = [0, -5, NaN, '40', undefined, null, 1, 250, 1000.5];

function summary(Cls, { holdings, price, invested }) {
    const market = {
        getStock: () => ({ price })
    };
    const inv = new Cls({ stockMarket: market });
    for (const [id, shares] of holdings) inv.portfolio.stocks[id] = { shares };
    inv.portfolio.initialInvestment = invested;
    return inv.getPortfolioSummary();
}

describe('InvestmentEcommerceSystem.getPortfolioSummary parity', () => {
    it('matches the original JS across seeded holdings and investments', () => {
        const r = prng(68);
        for (let i = 0; i < 400; i++) {
            const holdings = Array.from({ length: Math.floor(r() * 4) }, (_, k) => [`S${k}`, Math.floor(r() * 50)]);
            const input = {
                holdings,
                price: Math.round(r() * 30000) / 100,
                invested: r() < 0.8 ? Math.round(r() * 100000) / 100 : INVESTED[Math.floor(r() * INVESTED.length)]
            };
            expect(summary(LiveInv, input)).toStrictEqual(summary(RefInv, input));
        }
    });
});
