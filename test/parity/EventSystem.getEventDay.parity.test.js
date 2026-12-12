/**
 * Parity: EventSystem.getEventDay for recurring events (#3057). The frozen
 * reference is the original JS; the live method finds this year's occurrence, or
 * next year's once it has passed, in Rust (eventNextRecurringDay). JS keeps the
 * pinned-year branch, the defaults for month and day, and the Number() of fromDay.
 * Seeded recurring and pinned events with missing, NaN, string, zero and infinite
 * months, days and start days must give the same result (Object.is / toStrictEqual).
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

const MONTHS = [undefined, null, NaN, -1, 0, 1, 5, 11, 12, '3', 'x', Infinity];
const DAYS = [undefined, null, NaN, -2, 0, 1, 15, 30, 31, '7', 'x', Infinity];
const FROM = [undefined, null, NaN, -4, 0, 1, 2.5, 99, 360, 361, 362, 1000, '50', Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('EventSystem.getEventDay parity', () => {
    it('matches the original JS across 500 seeded recurring and pinned events', () => {
        const ref = new RefEvents(null);
        const live = new LiveEvents(null);
        const r = prng(57);
        for (let i = 0; i < 500; i++) {
            const pinned = r() < 0.2;
            const event = {
                month: r() < 0.8 ? Math.floor(r() * 12) : pick(r, MONTHS),
                day: r() < 0.8 ? Math.floor(r() * 30) + 1 : pick(r, DAYS)
            };
            if (pinned) event.year = 1 + Math.floor(r() * 5);
            const from = r() < 0.8 ? Math.floor(r() * 1500) : pick(r, FROM);
            const args = from === undefined ? [event] : [event, from];
            expect(live.getEventDay(...args)).toStrictEqual(ref.getEventDay(...args));
        }
        for (const m of MONTHS) {
            for (const d of DAYS) {
                for (const f of FROM) {
                    const event = { month: m, day: d };
                    const args = f === undefined ? [event] : [event, f];
                    expect(Object.is(live.getEventDay(...args), ref.getEventDay(...args))).toBe(true);
                }
            }
        }
    });
});
