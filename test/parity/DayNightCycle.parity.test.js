/**
 * Parity: DayNightCycle.getTimeOfDay now folds the slot into a map look in
 * Rust/WASM (dayNightLookForSlot, day_night.rs). The frozen JS
 * (reference/DayNightCycle.js) and the live class must agree on seeded slots,
 * including fractions, negatives, NaN, Infinity, strings, null, booleans, objects
 * and a missing timeManager, and update() must set the same classes.
 */
import { describe, it, expect } from 'vitest';
import { DayNightCycle } from '../../src/js/game/DayNightCycle.js';
import { DayNightCycle as ReferenceCycle } from './reference/DayNightCycle.js';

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

const ODD_SLOTS = [NaN, Infinity, -Infinity, undefined, null, '', ' ', '2', '4', '4.0', 'x', true, false,
    [], [3], {}, { valueOf: () => 4 }, -0, 0.5, 1.5, 3.5, 4.5, 3.999, 4.0000001, Number.MAX_VALUE];

function gameStateFor(r) {
    const k = r();
    if (k < 0.03) return {};
    if (k < 0.05) return { timeManager: null };
    if (k < 0.07) return { timeManager: {} };
    if (k < 0.3) return { timeManager: { timeSlot: ODD_SLOTS[Math.floor(r() * ODD_SLOTS.length)] } };
    if (k < 0.5) return { timeManager: { timeSlot: (r() - 0.3) * 12 } };
    return { timeManager: { timeSlot: Math.floor(r() * 10) - 2 } };
}

const timeClasses = (el) => [...el.classList].filter((c) => c.startsWith('time-')).sort();

describe('DayNightCycle parity', () => {
    it('getTimeOfDay matches the frozen JS over seeded slots', () => {
        const r = prng(6060);
        const seen = { morning: 0, noon: 0, night: 0 };
        for (let i = 0; i < 5000; i++) {
            const gs = gameStateFor(r);
            const ref = new ReferenceCycle(gs).getTimeOfDay();
            expect(new DayNightCycle(gs).getTimeOfDay()).toBe(ref);
            seen[ref]++;
        }
        // Non-vacuity: every look was produced
        expect(seen.morning).toBeGreaterThan(500);
        expect(seen.noon).toBeGreaterThan(500);
        expect(seen.night).toBeGreaterThan(500);
    });

    it('update() sets the same body and map classes as the frozen JS', () => {
        const r = prng(7171);
        for (let i = 0; i < 300; i++) {
            const states = Array.from({ length: 4 }, () => gameStateFor(r));
            const run = (Cls) => {
                document.body.className = '';
                document.body.innerHTML = '<div class="map-container"></div>';
                const map = document.querySelector('.map-container');
                const gs = { ...states[0] };
                const cycle = new Cls(gs);
                const out = [];
                for (const s of states) {
                    gs.timeManager = s.timeManager;
                    cycle.update();
                    out.push([cycle.currentTimeOfDay, timeClasses(document.body), timeClasses(map)]);
                }
                return out;
            };
            expect(run(DayNightCycle)).toEqual(run(ReferenceCycle));
        }
    });
});
