/**
 * Parity: RelationshipDialogueSystem.getPlayerAge (#3072). The frozen reference is the
 * original JS; the live method computes the start age plus the years from the day count
 * in Rust (playerAge). JS keeps the explicit playerAge read and the day coercion. Seeded
 * explicit ages and day counts (missing, zero, negative, fractional, NaN, string and
 * infinite values) must give the same age (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { RelationshipDialogueSystem as RefRDS } from './reference/RelationshipDialogueSystem.js';
import { RelationshipDialogueSystem as LiveRDS } from '../../src/js/game/dialogue/RelationshipDialogueSystem.js';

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

const AGES = [undefined, null, NaN, -3, 0, 18, 30.5, '40', Infinity, 'x'];
const DAYS = [undefined, null, NaN, -20, 0, 1, 2, 364, 365, 366, 1000.5, '730', Infinity, 'x'];

function age(Cls, gameState) {
    return new Cls(gameState).getPlayerAge();
}

describe('RelationshipDialogueSystem.getPlayerAge parity', () => {
    it('matches the original JS across seeded explicit ages and day counts', () => {
        const r = prng(72);
        for (let i = 0; i < 400; i++) {
            const gameState = {
                playerAge: r() < 0.5 ? undefined : AGES[Math.floor(r() * AGES.length)],
                timeManager: { totalDays: r() < 0.9 ? Math.floor(r() * 4000) : DAYS[Math.floor(r() * DAYS.length)] }
            };
            expect(Object.is(age(LiveRDS, gameState), age(RefRDS, gameState))).toBe(true);
        }
    });
});
