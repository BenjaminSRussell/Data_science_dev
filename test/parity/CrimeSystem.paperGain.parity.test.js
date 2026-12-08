/**
 * Parity: CrimeSystem.manipulateAndMeasure paper gain (#3062). The frozen reference is
 * the original JS; the live method rounds the gain in Rust (crimePaperGain). JS keeps
 * the stock reads, the manipulation call and the `|| 0` of the share count. A seeded
 * stub market drives both sides over prices, moves and share counts (including zero,
 * missing and NaN shares and a missing stock), and the results must match with Object.is.
 */
import { describe, it, expect } from 'vitest';
import { CrimeSystem as RefCrime } from './reference/CrimeSystem.js';
import { CrimeSystem as LiveCrime } from '../../src/js/game/CrimeSystem.js';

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

const OWNED = [undefined, null, 0, 1, 3, 7.5, NaN, '4'];

function run(Cls, { price, move, owned, missing }) {
    const stock = { price };
    const market = {
        getStock: () => (missing ? undefined : stock),
        manipulateStock: () => { stock.price = price + move; },
        portfolio: { getQuantity: () => owned }
    };
    const sys = new Cls({ stockMarket: market });
    return sys.manipulateAndMeasure('ACME', 'insider_pump', 1.3);
}

describe('CrimeSystem.manipulateAndMeasure parity', () => {
    it('matches the original JS across seeded prices, moves and share counts', () => {
        const r = prng(62);
        for (let i = 0; i < 500; i++) {
            const input = {
                price: Math.round(r() * 20000) / 100,
                move: (r() - 0.5) * 30,
                owned: r() < 0.8 ? Math.floor(r() * 20) : OWNED[Math.floor(r() * OWNED.length)],
                missing: r() < 0.05
            };
            expect(Object.is(run(LiveCrime, input), run(RefCrime, input))).toBe(true);
        }
    });

    it('rounds a half-cent move the same way', () => {
        const input = { price: 1, move: 0.0051, owned: 1, missing: false };
        expect(Object.is(run(LiveCrime, input), run(RefCrime, input))).toBe(true);
    });
});
