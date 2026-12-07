/**
 * Parity: RelationshipDialogueSystem.conditionHolds. The frozen reference is the
 * original JS; the live method applies the comparison operator in Rust
 * (dialogueCompare). Conditions cover every operator, the boolean and value
 * forms, and actual values that are missing, string, NaN, or infinite. Results
 * must match exactly.
 */
import { describe, it, expect } from 'vitest';
import { RelationshipDialogueSystem as RefSystem } from './reference/RelationshipDialogueSystem.js';
import { RelationshipDialogueSystem as LiveSystem } from '../../src/js/game/dialogue/RelationshipDialogueSystem.js';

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

const EXPECTED = ['>40', '>=40', '<40', '<=40', '==40', '> -3.5', ' <= 10 ', '==0', '>abc', '40', 'x', true, false, 40, null, undefined];
const ACTUAL = [undefined, null, NaN, Infinity, -Infinity, 0, 3, 39.9, 40, 40.1, 41, -4, '40', '41', 'x', true, false];

describe('RelationshipDialogueSystem.conditionHolds parity', () => {
    it('matches the original JS for every fixed condition and actual value', () => {
        for (const expected of EXPECTED) {
            for (const actual of ACTUAL) {
                expect(LiveSystem.conditionHolds(expected, actual)).toBe(RefSystem.conditionHolds(expected, actual));
            }
        }
    });

    it('matches the original JS across 1000 seeded comparisons', () => {
        const r = prng(47);
        const ops = ['>', '>=', '<', '<=', '=='];
        for (let i = 0; i < 1000; i++) {
            const op = ops[Math.floor(r() * ops.length)];
            const limit = Math.floor(r() * 200) - 50;
            const expected = `${op}${limit}`;
            const actual = r() < 0.1 ? ACTUAL[Math.floor(r() * ACTUAL.length)] : r() * 160 - 60;
            expect(LiveSystem.conditionHolds(expected, actual)).toBe(RefSystem.conditionHolds(expected, actual));
        }
    });
});
