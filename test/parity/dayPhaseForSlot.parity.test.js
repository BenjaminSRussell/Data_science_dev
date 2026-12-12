/**
 * Parity: TimeManager.dayPhaseForSlot. The frozen reference is the original JS;
 * the live function now calls Rust (dayPhaseForSlot). Slots include missing,
 * NaN, string, negative and out-of-range values. Results must match exactly.
 */
import { describe, it, expect } from 'vitest';
import { dayPhaseForSlot as refPhase } from './reference/dayPhaseForSlot.js';
import { dayPhaseForSlot as livePhase } from '../../src/js/game/TimeManager.js';

const SLOTS = [undefined, null, NaN, Infinity, -Infinity, -1, 0, 1, 2, 3, 4, 5, 6, 99, '0', '3', '4', 'x', true, [], 2.5, 3.9];

describe('dayPhaseForSlot parity', () => {
    it('matches the original JS for every fixed slot', () => {
        for (const slot of SLOTS) {
            expect(Object.is(livePhase(slot), refPhase(slot))).toBe(true);
        }
    });

    it('matches the original JS across 500 seeded slots', () => {
        let a = 12345;
        const rand = () => {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        for (let i = 0; i < 500; i++) {
            const slot = Math.floor(rand() * 14) - 4 + (rand() < 0.2 ? rand() : 0);
            expect(Object.is(livePhase(slot), refPhase(slot))).toBe(true);
        }
    });
});
