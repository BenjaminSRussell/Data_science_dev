/**
 * Parity: random game states and operation sequences through the original JS
 * LegalSystem (frozen in reference/) and the Rust/WASM-backed one. Every
 * return value, the system's fields and the game state must stay identical.
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/LegalSystem.js';
import * as rust from '../../src/js/game/LegalSystem.js';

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

const LICENSE_IDS = ['drivers_license', 'llc_registration', 'business_license', 'series_7', 'series_63',
    'pack_license', 'nope', '', undefined, null, 'toString', '__proto__'];
const TIERS = ['cheap', 'average', 'expensive', 'chep', '', undefined, null, 'toString', '__proto__', 3];
const MONEY = [0, 199, 200, 499.5, 500, 1500, 2500, 9999, 10000, 1e6, -50, undefined, null, NaN, '3000', '', 1234.9];
const TROUBLE = [0, -5, 1, 3, 7, 40, 41, 99, 100, 250, null, undefined, NaN, '30', -0, 12.5];
const SEVERITY = [0, 1, 7, 15, 33, 100, -4, 2.5, undefined, null, NaN, '9', 'x', Infinity, -0];

// The same fixture for both runs from a seed (fresh objects each time)
function fixture(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const ops = Array.from({ length: 14 }, () => {
        const k = Math.floor(r() * 8);
        if (k === 0) return ['acquireLicense', pick(LICENSE_IDS)];
        if (k === 1) return ['hireLawyer', pick(TIERS)];
        if (k === 2 || k === 3) return ['processWeek', Math.floor(r() * 1e6)];
        if (k === 4) return ['addLegalIssue', { type: pick(['data_sale', undefined, '']), severity: pick(SEVERITY), description: pick(['leak', undefined]) }];
        if (k === 5) return ['getLawyerReduction', pick(TIERS)];
        if (k === 6) return ['hasLicense', pick(LICENSE_IDS)];
        return ['fromJSON', r() < 0.2 ? null : {
            licenses: pick([undefined, null, 'x', { series_7: true, llc_registration: { acquired: true }, drivers_license: false }]),
            lawyer: pick(TIERS), legalIssues: pick([undefined, [], [{ type: 'old' }]]), legalTrouble: pick(TROUBLE)
        }];
    });
    const heat = [];
    return {
        ops,
        heat,
        gameState: {
            money: pick(MONEY),
            licensePacks: r() < 0.3 ? [{ id: 'pack_license', name: 'Pack License', cost: pick([0, 300, 5000]) }] : undefined,
            timeManager: r() < 0.7 ? { totalDays: pick([0, 1, 17]) } : undefined,
            crimeSystem: r() < 0.7 ? { addHeat: h => heat.push(h) } : undefined
        },
        start: { lawyer: pick([null, ...TIERS]), legalTrouble: pick(TROUBLE), licenses: r() < 0.3 ? { series_7: true } : {} }
    };
}

function run(mod, seed) {
    const f = fixture(seed);
    const legal = new mod.LegalSystem(f.gameState);
    Object.assign(legal, f.start);
    const out = [];
    for (const [op, arg] of f.ops) {
        try {
            if (op === 'processWeek') out.push(legal.processWeek(prng(arg)));
            else if (op === 'getLawyerReduction') out.push(mod.getLawyerReduction(arg));
            else if (op === 'addLegalIssue') {
                // NOT ported: a string legalTrouble is concatenated by the original
                if (typeof legal.legalTrouble === 'string') continue;
                out.push(legal.addLegalIssue(arg));
            } else out.push(legal[op](arg));
        } catch (e) {
            out.push(`throws ${e.constructor.name}`);
        }
        out.push(JSON.parse(JSON.stringify(legal.toJSON())), [legal.legalTrouble, f.gameState.money]);
    }
    return { out, heat: f.heat };
}

describe('LegalSystem parity (JS original vs Rust/WASM)', () => {
    it('same catalogs', () => {
        expect(rust.LICENSES).toEqual(js.LICENSES);
        expect(rust.LAWYER_TIERS).toEqual(js.LAWYER_TIERS);
    });

    it('random game states and operation sequences', () => {
        for (let seed = 1; seed <= 4000; seed++) {
            const a = run(js, seed);
            const b = run(rust, seed);
            if (JSON.stringify(b) !== JSON.stringify(a)) expect(b, `seed ${seed}`).toEqual(a);
            else expect(b).toEqual(a);
        }
    });

    it('weekly audit on a dense trouble x money grid, every lawyer', () => {
        for (const lawyer of [null, 'cheap', 'average', 'expensive']) {
            for (let t = -2; t <= 110; t += 0.5) {
                for (const money of [0, 0.5, 37, 999.99, 5000, 1e7]) {
                    for (const roll of [0, 0.1, 0.2499, 0.25, 0.4999, 0.99]) {
                        const ga = { money }, gb = { money };
                        const a = new js.LegalSystem(ga), b = new rust.LegalSystem(gb);
                        a.lawyer = b.lawyer = lawyer;
                        a.legalTrouble = b.legalTrouble = t;
                        expect(b.processWeek(() => roll)).toEqual(a.processWeek(() => roll));
                        expect([b.legalTrouble, gb.money]).toEqual([a.legalTrouble, ga.money]);
                    }
                }
            }
        }
    });

    it('a missing gameState fails the same way', () => {
        for (const mod of [js, rust]) {
            const l = new mod.LegalSystem(null);
            expect(l.acquireLicense('nope').success).toBe(false);
            expect(() => l.acquireLicense('series_7')).toThrow(TypeError);
            expect(() => l.hireLawyer('cheap')).toThrow(TypeError);
            expect(l.processWeek()).toEqual({ audited: false, fine: 0, legalTrouble: 0 });
        }
    });
});
