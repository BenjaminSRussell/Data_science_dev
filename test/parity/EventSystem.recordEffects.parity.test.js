/**
 * Parity: EventSystem.recordEffects npcAvailability merge (#3059). The frozen
 * reference is the original JS (Math.min); the live method takes the lower share in
 * Rust (eventNpcAvailabilityMerge). JS keeps the first-write branch and the Number()
 * of both operands. Seeded sequences of shares (including NaN, strings and undefined
 * effects) must leave the same merged value (Object.is).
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

const SHARES = [undefined, null, NaN, -1, 0, 0.3, 0.5, 1, 2, Infinity, '0.4', 'x'];

describe('EventSystem.recordEffects parity', () => {
    it('merges npcAvailability the same as the original JS across seeded sequences', () => {
        const r = prng(59);
        for (let i = 0; i < 400; i++) {
            const ref = new RefEvents(null);
            const live = new LiveEvents(null);
            const day = Math.floor(r() * 500);
            const n = 1 + Math.floor(r() * 4);
            for (let j = 0; j < n; j++) {
                const v = SHARES[Math.floor(r() * SHARES.length)];
                const effects = r() < 0.1 ? undefined : { npcAvailability: v };
                ref.recordEffects(day, effects);
                live.recordEffects(day, effects);
            }
            expect(Object.is(live.todayEffects?.npcAvailability, ref.todayEffects?.npcAvailability)).toBe(true);
        }
    });
});
