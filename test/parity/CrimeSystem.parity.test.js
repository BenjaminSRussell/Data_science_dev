/**
 * Parity: random game states and operation sequences through the original JS
 * CrimeSystem (frozen in reference/) and the Rust/WASM-backed one, with
 * Math.random fed the same seeded stream. Every return value, the system's
 * fields, the game state and every call into other systems must match.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as js from './reference/CrimeSystem.js';
import * as rust from '../../src/js/game/CrimeSystem.js';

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

const TYPES = ['pump_dump', 'insider_trading', 'rathole', 'fabricate_data', 'arson', '', undefined, null, 'toString'];
const AMOUNTS = [0, -5, 1, 100, 2500.5, 1e9, '100', 'abc', NaN, undefined, null, Infinity];
const HEAT = [0, 5, 40, 75, 79, 80, 81, 95, 100, 120, -10, 2.5];
const STATS = [0, 10, 25, 50, 100, undefined, null, '20', NaN];

function fixture(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const calls = [];
    const stock = { price: pick([10, 55.5, 100]) };
    const luck = pick(STATS), focus = pick(STATS), held = pick([0, 3, 40]);
    const gameState = {
        money: pick([0, 99, 100, 5000, 1e6, -20, NaN, undefined, null]),
        reputation: pick([0, 50, undefined]),
        characterStats: r() < 0.85 ? {
            getStat: id => (id === 'luck' ? luck : focus),
            modifyEthics: d => calls.push(['ethics', d])
        } : undefined,
        stockMarket: r() < 0.8 ? {
            getStock: id => (id === 'TECH' ? stock : undefined),
            manipulateStock: (id, type, m) => {
                calls.push(['manipulate', id, type, m]);
                if (id === 'TECH') stock.price = Math.round(stock.price * m * 100) / 100;
            },
            portfolio: r() < 0.7 ? { getQuantity: id => (id === 'TECH' ? held : 0) } : undefined
        } : undefined,
        mainGame: r() < 0.7 ? { handleArrest: reason => calls.push(['arrest', reason]) } : undefined
    };
    const start = {
        heat: pick(HEAT),
        crimesCommitted: pick([0, 1, 4, 10, 15]),
        jailTimeServed: pick([0, 2]),
        isUnderInvestigation: pick([false, true, 1, 0, '']),
        investigationDays: pick([0, 1, 2, 3, 6, 7, 9])
    };
    const ops = Array.from({ length: 16 }, () => {
        const k = Math.floor(r() * 14);
        if (k <= 4) return ['commitCrime', pick(TYPES), r() < 0.5 ? pick(['TECH', 'NONE', undefined]) : pick(AMOUNTS)];
        if (k === 5 || k === 6) return ['processDay'];
        if (k === 7) return ['addHeat', pick([0, 5, 10, 25, 60, -30, undefined]) /* a string amount is concatenated by the original: not ported */];
        if (k === 8) return ['decayHeat'];
        if (k === 9) return ['processHeatEvents'];
        if (k === 10) return [pick(['triggerInvestigation', 'recordArrest', 'serveJailDay', 'handleArrest', 'getSituationalRisk'])];
        if (k === 11) {
            return [pick(['executePumpAndDump', 'executeInsiderTrading', 'executeRathole', 'executeFabricateData']),
                pick(['TECH', 100, '50', -1]), pick([0, 30, 55.5, 120, NaN]), pick(STATS), pick(STATS)];
        }
        if (k === 12) return ['setHeat', pick(HEAT)];
        return ['fromJSON', r() < 0.2 ? null : {
            heat: pick([...HEAT, undefined, null]), crimesCommitted: pick([0, 3, undefined]),
            isUnderInvestigation: pick([true, false, 1, undefined]), investigationDays: pick([0, 2, 6, undefined])
        }];
    });
    return { gameState, start, ops, calls, randomSeed: seed * 13 + 5 };
}

let stream = Math.random;

function run(mod, seed) {
    const f = fixture(seed);
    const random = prng(f.randomSeed);
    stream = random;
    const crime = new mod.CrimeSystem(f.gameState);
    Object.assign(crime, f.start);
    const out = [];
    for (const [op, ...args] of f.ops) {
        try {
            if (op === 'setHeat') crime.heat = args[0];
            else out.push(crime[op](...args));
        } catch (e) {
            out.push(`throws ${e.constructor.name}`);
        }
        const { characterStats, stockMarket, mainGame, ...plain } = f.gameState;
        out.push(crime.toJSON(), plain, Boolean(characterStats && stockMarket && mainGame));
    }
    return { out, calls: f.calls, randomLeft: random() };
}

describe('CrimeSystem parity (JS original vs Rust/WASM)', () => {
    beforeAll(() => {
        vi.spyOn(Math, 'random').mockImplementation(() => stream());
    });
    afterAll(() => vi.restoreAllMocks());

    it('random game states and operation sequences', () => {
        for (let seed = 1; seed <= 4000; seed++) {
            const a = run(js, seed);
            const b = run(rust, seed);
            if (JSON.stringify(b) !== JSON.stringify(a)) expect(b, `seed ${seed}`).toEqual(a);
            else expect(b).toEqual(a);
        }
    });

    it('every crime against a dense roll x heat x luck grid', () => {
        for (const type of ['pump_dump', 'insider_trading', 'rathole', 'fabricate_data']) {
            for (let heat = 0; heat <= 100; heat += 2.5) {
                for (const luck of [0, 25, 50]) {
                    for (const focus of [0, 50, 100]) {
                        for (const roll of [0, 0.049, 0.05, 0.1, 0.15, 0.3, 0.5, 0.7, 0.99]) {
                            const make = mod => {
                                const gs = { money: 1000, reputation: 0, characterStats: { getStat: id => (id === 'luck' ? luck : focus) } };
                                const c = new mod.CrimeSystem(gs);
                                c.heat = heat;
                                c.crimesCommitted = 3;
                                stream = () => roll;
                                const result = c.commitCrime(type, 200);
                                delete gs.characterStats;
                                return [result, c.toJSON(), gs];
                            };
                            expect(make(rust)).toEqual(make(js));
                        }
                    }
                }
            }
        }
    });
});
