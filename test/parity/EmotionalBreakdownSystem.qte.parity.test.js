/**
 * Parity: EmotionalBreakdownSystem.getQuickTimeSeconds (#3071). The frozen reference is
 * the original JS; the live method clamps the answer window to 3..30 seconds in Rust
 * (breakdownClampQte). JS keeps the time-pressure switch, the finite and positive guard
 * and the default. Seeded settings (missing, zero, negative, fractional, above the
 * window, infinite, NaN and string values) must give the same window (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { EmotionalBreakdownSystem as RefEB } from './reference/EmotionalBreakdownSystem.js';
import { EmotionalBreakdownSystem as LiveEB } from '../../src/js/game/dialogue/EmotionalBreakdownSystem.js';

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

const VALUES = [undefined, null, NaN, -4, 0, 2, 3, 12.5, 30, 45, Infinity, '8', 'x'];

function window_(Cls, settings) {
    return new Cls({ settings }).getQuickTimeSeconds();
}

describe('EmotionalBreakdownSystem.getQuickTimeSeconds parity', () => {
    it('matches the original JS across seeded settings', () => {
        const r = prng(71);
        for (let i = 0; i < 400; i++) {
            const settings = {
                reduceTimePressure: r() < 0.1,
                breakdownQteSeconds: r() < 0.8 ? Math.round(r() * 4000) / 100 : VALUES[Math.floor(r() * VALUES.length)]
            };
            expect(Object.is(window_(LiveEB, settings), window_(RefEB, settings))).toBe(true);
        }
    });
});
