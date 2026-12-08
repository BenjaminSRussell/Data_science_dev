/**
 * Parity: EventSystem.scheduleStockEvents crash severity and bull boost (#3060). The
 * frozen reference is the original JS; the live method sizes each stock event from its
 * draw in Rust (eventCrashSeverity, eventBullBoost). JS keeps the draw order and the
 * day-of-year split. Math.random is replaced by the same seeded sequence for both sides,
 * and the scheduled events must match exactly (toStrictEqual).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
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

function scheduleWith(Cls, seed) {
    const spy = vi.spyOn(Math, 'random').mockImplementation(prng(seed));
    try {
        const ev = new Cls(null);
        ev.upcomingEvents = [];
        ev.scheduleStockEvents();
        return ev.upcomingEvents;
    } finally {
        spy.mockRestore();
    }
}

describe('EventSystem.scheduleStockEvents parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('schedules the same crashes and bull runs as the original JS across seeds', () => {
        for (let seed = 1; seed <= 300; seed++) {
            expect(scheduleWith(LiveEvents, seed)).toStrictEqual(scheduleWith(RefEvents, seed));
        }
    });

    it('keeps the draw bounds at the edges (0 and just under 1)', () => {
        for (const value of [0, 0.999999]) {
            const spy = vi.spyOn(Math, 'random').mockReturnValue(value);
            const live = new LiveEvents(null);
            live.upcomingEvents = [];
            live.scheduleStockEvents();
            spy.mockRestore();
            const ref = new RefEvents(null);
            ref.upcomingEvents = [];
            const spy2 = vi.spyOn(Math, 'random').mockReturnValue(value);
            ref.scheduleStockEvents();
            spy2.mockRestore();
            expect(live.upcomingEvents).toStrictEqual(ref.upcomingEvents);
        }
    });
});
