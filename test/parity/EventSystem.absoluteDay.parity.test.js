/**
 * Parity: EventSystem.absoluteDay (#3055). The frozen reference is the original JS;
 * the live method sums the calendar days in Rust (eventAbsoluteDay) and keeps the
 * defaults for missing parts (year 1, month 0, day 1) in JS. Seeded and edge year,
 * month and day values, including missing, NaN, negative, string and fractional
 * parts, must give the same absolute day (Object.is).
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

const EDGE = [undefined, null, NaN, -3, 0, 1, 2.5, 12, 30, '4', 'x', Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('EventSystem.absoluteDay parity', () => {
    it('matches the original JS across 500 seeded and edge calendar dates', () => {
        const r = prng(41);
        for (let i = 0; i < 500; i++) {
            const year = r() < 0.7 ? Math.floor(r() * 40) - 2 : pick(r, EDGE);
            const month = r() < 0.7 ? Math.floor(r() * 12) : pick(r, EDGE);
            const day = r() < 0.7 ? Math.floor(r() * 31) + 1 : pick(r, EDGE);
            expect(Object.is(LiveEvents.absoluteDay(year, month, day), RefEvents.absoluteDay(year, month, day))).toBe(true);
        }
        for (const y of EDGE) {
            for (const m of EDGE) {
                for (const d of EDGE) {
                    expect(Object.is(LiveEvents.absoluteDay(y, m, d), RefEvents.absoluteDay(y, m, d))).toBe(true);
                }
            }
        }
    });
});
