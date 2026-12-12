/**
 * Parity: Stock.update (the day's price step). The frozen reference is the
 * original JS; the live module applies the arithmetic in Rust (stockStep).
 * Math.random is pinned to the same seeded sequence for both runs, so price,
 * change, volume and history must match exactly.
 */
import { describe, it, expect, vi } from 'vitest';
import { Stock as RefStock } from './reference/StockMarket.js';
import { Stock as LiveStock } from '../../src/js/game/StockMarket.js';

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

const MARKETS = ['US', 'EU', 'ASIA'];
const SECTORS = ['tech', 'energy', 'retail'];

function scenario(seed) {
    const r = prng(seed * 7919);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const trends = { US: (r() - 0.5) * 0.01, EU: (r() - 0.5) * 0.01, ASIA: r() < 0.2 ? undefined : (r() - 0.5) * 0.01 };
    const sectorEffects = { tech: (r() - 0.5) * 0.02, energy: r() < 0.5 ? 0 : (r() - 0.5) * 0.02 };
    const worldEvents = [];
    if (r() < 0.6) {
        worldEvents.push({
            affectsMarket: [pick(MARKETS)], marketImpact: (r() - 0.5) * 0.05,
            affectsSector: [pick(SECTORS)], sectorImpact: (r() - 0.5) * 0.03,
            affectsStock: [1], stockImpact: (r() - 0.5) * 0.02
        });
    }
    const correlations = { 2: 0.5, 3: 0.3 };
    const related = [
        { id: 2, sector: pick(SECTORS), market: pick(MARKETS), lastChangePct: (r() - 0.5) * 0.04 },
        { id: 3, sector: pick(SECTORS), market: pick(MARKETS), prevChangePct: (r() - 0.5) * 0.04 },
        { id: 1, sector: 'tech', market: 'US', lastChangePct: 0.01 }
    ];
    const price = 1 + r() * 300;
    const volatility = 0.01 + r() * 0.08;
    const sector = pick(SECTORS);
    const market = pick(MARKETS);
    const mult = pick([undefined, 1, 0, 1.5, 2.5]);
    return { trends, sectorEffects, worldEvents, related, price, volatility, sector, market, mult, correlations };
}

function runWith(Cls, s, seed) {
    const random = prng(seed);
    const spy = vi.spyOn(Math, 'random').mockImplementation(random);
    try {
        const stock = new Cls(1, 'TST', 'Test', s.price, s.volatility, s.sector, s.market, s.correlations);
        stock.update(s.trends, s.sectorEffects, s.worldEvents, s.related, s.mult);
        return { price: stock.price, lastChange: stock.lastChange, lastChangePct: stock.lastChangePct, volume: stock.volume, history: [...stock.history] };
    } finally {
        spy.mockRestore();
    }
}

describe('StockMarket update parity (original JS vs Rust stockStep)', () => {
    it('matches the original update for 500 seeded days', () => {
        for (let seed = 1; seed <= 500; seed++) {
            const s = scenario(seed);
            const expected = runWith(RefStock, s, seed);
            const got = runWith(LiveStock, s, seed);
            expect(got, `seed ${seed}`).toStrictEqual(expected);
        }
    });
});
