/**
 * Parity: MenuThemeSystem.meetsRequirement, getThemeForGameState and checkThemeUnlocks. The
 * unlock and auto-select rules now come from Rust/WASM (menuThemeMeetsRequirement,
 * menuThemePick, menu_theme.rs). The frozen JS (reference/MenuThemeSystem.js) and the live
 * class must agree on seeded requirements, theme sets and game states, including NaN, null,
 * missing fields, negatives, numeric strings, non-numbers and falsy requirements.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { MenuThemeSystem } from '../../src/js/game/MenuThemeSystem.js';
import { MenuThemeSystem as ReferenceMenuThemeSystem } from './reference/MenuThemeSystem.js';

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

const KEYS = ['rankIndex', 'tasksCompleted', 'reputation', 'money'];
const IDS = ['starter', 'corporate', 'executive', 'dataViz', 'minimalist'];

function oneOf(r, list) {
    return list[Math.floor(r() * list.length)];
}

// A field value: mostly small numbers, with every odd case JS coerces
function value(r) {
    const roll = r();
    if (roll < 0.55) return Math.floor(r() * 9) - 2;
    if (roll < 0.62) return Math.floor(r() * 600);
    return oneOf(r, [NaN, null, undefined, '3', '  4 ', 'abc', '', true, false, -0, Infinity,
        -Infinity, 2.5, [], [5], { valueOf: () => 4 }, {}]);
}

function requirement(r) {
    const roll = r();
    if (roll < 0.1) return oneOf(r, [null, undefined, 0, '', false]);
    if (roll < 0.15) return oneOf(r, [7, 'req', true]);
    const req = {};
    for (const key of KEYS) {
        const k = r();
        if (k < 0.45) continue;
        if (k < 0.5) req[key] = undefined;
        else req[key] = value(r);
    }
    if (r() < 0.1) req.other = 99;
    return req;
}

function gameState(r) {
    const roll = r();
    if (roll < 0.05) return oneOf(r, [null, undefined, 0, '']);
    if (roll < 0.08) return oneOf(r, [7, 'state', true]);
    const state = {};
    for (const key of KEYS) {
        if (r() < 0.75) state[key] = value(r);
    }
    return state;
}

// A theme set; the same seed builds identical copies for the reference and the live class
function themes(r, allowNull = true) {
    const out = {};
    for (const id of IDS) {
        const roll = r();
        if (id !== 'starter' && roll < 0.05) continue;
        if (allowNull && id !== 'starter' && roll < 0.08) { out[id] = null; continue; }
        const theme = { id, unlocked: r() < 0.5 ? r() < 0.5 : oneOf(r, [1, 0, 'yes', '', null]) };
        if (r() < 0.85) theme.unlockRequirement = requirement(r);
        out[id] = theme;
    }
    return out;
}

function system(Cls, seed, gen) {
    const sys = Object.create(Cls.prototype);
    sys.themes = gen(prng(seed));
    sys.currentTheme = 'starter';
    return sys;
}

function keyOf(sys, theme) {
    return Object.keys(sys.themes).find(id => sys.themes[id] === theme);
}

describe('MenuThemeSystem parity', () => {
    beforeEach(() => { localStorage.clear(); });

    it('meetsRequirement matches the frozen JS over seeded requirements and states', () => {
        const r = prng(2718);
        const ref = system(ReferenceMenuThemeSystem, 1, themes);
        const live = system(MenuThemeSystem, 1, themes);
        let met = 0, unmet = 0;
        for (let i = 0; i < 6000; i++) {
            const req = requirement(r);
            const state = gameState(r);
            const expected = ref.meetsRequirement(req, state);
            expect(live.meetsRequirement(req, state), JSON.stringify({ i, req, state })).toBe(expected);
            if (expected) met++; else unmet++;
        }
        expect(met).toBeGreaterThan(1000);
        expect(unmet).toBeGreaterThan(1000);
    });

    it('getThemeForGameState matches the frozen JS over seeded theme sets and states', () => {
        const r = prng(1618);
        const picked = {};
        for (let i = 0; i < 4000; i++) {
            const seed = 1000 + i;
            const ref = system(ReferenceMenuThemeSystem, seed, themes);
            const live = system(MenuThemeSystem, seed, themes);
            const state = gameState(r);
            const expected = keyOf(ref, ref.getThemeForGameState(state));
            expect(keyOf(live, live.getThemeForGameState(state)), JSON.stringify({ i, state })).toBe(expected);
            picked[expected] = (picked[expected] || 0) + 1;
        }
        // Non-vacuity: every theme is picked often, not only the starter fallback
        for (const id of IDS) expect(picked[id] || 0, id).toBeGreaterThan(100);
    });

    it('getThemeForGameState matches on the real theme table', () => {
        const r = prng(42);
        const ref = new ReferenceMenuThemeSystem();
        const live = new MenuThemeSystem();
        for (let i = 0; i < 2000; i++) {
            for (const id of IDS) {
                const open = r() < 0.6;
                ref.themes[id].unlocked = open;
                live.themes[id].unlocked = open;
            }
            const state = gameState(r);
            expect(live.getThemeForGameState(state).id).toBe(ref.getThemeForGameState(state).id);
        }
    });

    it('checkThemeUnlocks unlocks the same themes as the frozen JS', () => {
        const r = prng(577);
        let unlockedSome = 0;
        for (let i = 0; i < 2000; i++) {
            const seed = 9000 + i;
            // checkThemeUnlocks reads every theme, so a null entry would throw in both
            const noNull = rr => themes(rr, false);
            const ref = system(ReferenceMenuThemeSystem, seed, noNull);
            const live = system(MenuThemeSystem, seed, noNull);
            const before = IDS.filter(id => ref.themes[id]?.unlocked === true).length;
            const state = gameState(r);
            ref.checkThemeUnlocks(state);
            live.checkThemeUnlocks(state);
            const flags = sys => IDS.map(id => (sys.themes[id] ? sys.themes[id].unlocked : 'none'));
            expect(flags(live)).toEqual(flags(ref));
            if (IDS.filter(id => ref.themes[id]?.unlocked === true).length > before) unlockedSome++;
        }
        expect(unlockedSome).toBeGreaterThan(200);
    });
});
