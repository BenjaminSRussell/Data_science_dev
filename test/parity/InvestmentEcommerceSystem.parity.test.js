/**
 * Parity: InvestmentEcommerceSystem.processWeeklyOperations. The frozen
 * reference is the original JS; the live module does the week's arithmetic in
 * Rust (ecommerceWeek). Random stores run several weeks in a row so marketing
 * decay and reputation carry over. Results, business state and money must
 * match exactly after every week.
 */
import { describe, it, expect } from 'vitest';
import { InvestmentEcommerceSystem as RefSystem } from './reference/InvestmentEcommerceSystem.js';
import { InvestmentEcommerceSystem as LiveSystem } from '../../src/js/game/InvestmentEcommerceSystem.js';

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

const MARKETING = [0, 1, 500, 1500, 2500, 9000, 50000];

/** Store scenario: products with prices and stock, plus marketing and reputation. */
function scenario(seed) {
    const r = prng(seed * 4211);
    const count = Math.floor(r() * 6); // 0..5 products
    const products = [];
    const inventory = {};
    for (let i = 0; i < count; i++) {
        const id = `p${i}`;
        const price = r() < 0.2 ? Math.floor(r() * 40) : Math.round(r() * 5000) / 100;
        products.push({ id, name: `Product ${i}`, price });
        inventory[id] = r() < 0.15 ? 0 : Math.floor(r() * 60);
    }
    const marketingBudget = MARKETING[Math.floor(r() * MARKETING.length)];
    const reputation = Math.floor(r() * 101);
    return { products, inventory, marketingBudget, reputation };
}

function build(Cls, s) {
    const sys = new Cls({ money: 1_000_000 });
    sys.startEcommerceBusiness('Shop', 0);
    const business = sys.ecommerceBusiness;
    business.products = s.products.map(p => ({ ...p }));
    business.inventory = { ...s.inventory };
    business.marketingBudget = s.marketingBudget;
    business.reputation = s.reputation;
    return sys;
}

describe('InvestmentEcommerceSystem.processWeeklyOperations parity', () => {
    it('matches the original JS across 300 stores over 4 weeks each', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const s = scenario(seed);
            const ref = build(RefSystem, s);
            const live = build(LiveSystem, s);
            for (let week = 1; week <= 4; week++) {
                const expected = ref.processWeeklyOperations();
                const actual = live.processWeeklyOperations();
                expect(actual, `seed ${seed} week ${week}`).toStrictEqual(expected);
                expect(live.ecommerceBusiness, `seed ${seed} week ${week}`).toStrictEqual(ref.ecommerceBusiness);
                expect(live.gameState.money, `seed ${seed} week ${week}`).toBe(ref.gameState.money);
            }
        }
    });

    it('returns null without a business, as before', () => {
        const live = new LiveSystem({ money: 0 });
        expect(live.processWeeklyOperations()).toBeNull();
    });
});
