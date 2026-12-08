/**
 * Parity: EventSystem.dayOfYearToDate (#3056). The frozen reference is the original
 * JS; the live method splits the day of the year into month and day in Rust
 * (eventDayOfYearToDate) and keeps the Number() || 0 of the input in JS. Seeded and
 * edge day-of-year values, including missing, NaN, negative, fractional, large,
 * string and infinite values, must give the same { month, day } (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { EventSystem as RefEvents } from './reference/EventSystem.js';
import { EventSystem as LiveEvents } from '../../src/js/game/events/EventSystem.js';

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

const EDGE = [undefined, null, NaN, -0.5, -7, 0, 0.99, 29.5, 30, 359, 360, 361, 1000.7, '42', 'x', Infinity, -Infinity];

describe('EventSystem.dayOfYearToDate parity', () => {
    it('matches the original JS across 500 seeded and edge day-of-year values', () => {
        const r = prng(53);
        for (let i = 0; i < 500; i++) {
            const d = r() < 0.8 ? r() * 800 - 40 : EDGE[Math.floor(r() * EDGE.length)];
            expect(LiveEvents.dayOfYearToDate(d)).toStrictEqual(RefEvents.dayOfYearToDate(d));
        }
        for (const d of EDGE) {
            const a = RefEvents.dayOfYearToDate(d);
            const b = LiveEvents.dayOfYearToDate(d);
            expect(Object.is(b.month, a.month)).toBe(true);
            expect(Object.is(b.day, a.day)).toBe(true);
        }
    });
});
