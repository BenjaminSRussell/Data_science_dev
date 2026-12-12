/**
 * Parity: random game states and buy/rent sequences through the original JS
 * Housing module (frozen in reference/) and the Rust/WASM-backed one. Every
 * return value and the game state after each step must be identical.
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/Housing.js';
import * as rust from '../../src/js/game/Housing.js';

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

const LEVELS = ['apartment', 'condo', 'house', 'mansion', 'castle', '', undefined, null, 2, 'toString', '__proto__', 'Condo'];
const MONEY = [0, 49999, 50000, 199999.5, 200000, 250000, 999999, 1e6, 5e6, -10, undefined, null, NaN, '60000', '', Infinity];
const DAYS = [0, 6, 7, 13.9, 14, 21, 700, -1, -0, -7.5, undefined, null, NaN, '14', Infinity, 1e15];
const LAST = [null, undefined, 0, -0, 1, 2, 3, 100, '2', NaN, 2.5, true];
const ACTIVITIES = ['browse_properties', 'collect_rent', 'buy_property', 'sleep', '', undefined];

function fixture(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const renames = [];
    const gameState = r() < 0.05 ? null : {
        housingLevel: pick(LEVELS),
        money: pick(MONEY),
        totalSpent: pick([0, 100, undefined, NaN, '5']),
        totalEarned: pick([0, 100, undefined, NaN, '5']),
        weeklyIncome: pick([0, 25, undefined, null]),
        lastHousingRentWeek: pick(LAST),
        timeManager: r() < 0.8 ? { totalDays: pick(DAYS) } : undefined,
        worldMap: r() < 0.6 ? { updateLocation: (id, patch) => renames.push([id, patch]) } : undefined
    };
    const ops = Array.from({ length: 12 }, () => {
        const k = Math.floor(r() * 9);
        if (k <= 1) return ['buyNextHome'];
        if (k <= 3) return ['collectHousingRent'];
        if (k === 4) return ['advanceDays', pick([0, 1, 7, 30])];
        if (k === 5) return ['addMoney', pick([0, 50000, 1e6])];
        if (k === 6) return ['housingActivityLabel', pick(ACTIVITIES), pick(LEVELS)];
        if (k === 7) return ['housingListings', pick(LEVELS)];
        return ['lookup', pick(LEVELS)];
    });
    return { gameState, ops, renames };
}

function run(mod, seed) {
    const f = fixture(seed);
    const gs = f.gameState;
    const out = [];
    for (const [op, a, b] of f.ops) {
        if (op === 'buyNextHome') out.push(mod.buyNextHome(gs));
        else if (op === 'collectHousingRent') out.push(mod.collectHousingRent(gs));
        else if (op === 'advanceDays') {
            if (gs?.timeManager) gs.timeManager.totalDays = (Number(gs.timeManager.totalDays) || 0) + a;
        } else if (op === 'addMoney') {
            if (gs) gs.money = (Number(gs.money) || 0) + a;
        } else if (op === 'housingActivityLabel') out.push(mod.housingActivityLabel(a, b));
        else if (op === 'housingListings') out.push(mod.housingListings(a));
        else out.push([mod.isHousingLevel(a), mod.housingTier(a), mod.nextHousingTier(a)]);
        if (gs) {
            const { worldMap, timeManager, ...plain } = gs;
            out.push({ ...plain, days: timeManager?.totalDays, hasMap: Boolean(worldMap) });
        }
    }
    return { out, renames: f.renames };
}

describe('Housing parity (JS original vs Rust/WASM)', () => {
    it('same ladder', () => {
        expect(rust.HOUSING_LADDER).toEqual(js.HOUSING_LADDER);
    });

    it('random game states and buy/rent sequences', () => {
        for (let seed = 1; seed <= 5000; seed++) {
            const a = run(js, seed);
            const b = run(rust, seed);
            if (JSON.stringify(b) !== JSON.stringify(a)) expect(b, `seed ${seed}`).toEqual(a);
            else expect(b).toEqual(a);
        }
    });

    it('rent weeks on a dense day grid', () => {
        for (let day = -30; day <= 400; day += 0.25) {
            for (const last of [null, 0, 1, Math.floor(day / 7), Math.floor(day / 7) - 1]) {
                const ga = { housingLevel: 'condo', money: 1, lastHousingRentWeek: last, timeManager: { totalDays: day } };
                const gb = { ...ga, timeManager: { totalDays: day } };
                expect(rust.collectHousingRent(gb), String(day)).toEqual(js.collectHousingRent(ga));
                expect(gb).toEqual(ga);
            }
        }
    });
});
