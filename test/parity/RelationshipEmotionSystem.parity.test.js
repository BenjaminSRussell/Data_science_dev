/**
 * Parity: RelationshipEmotionSystem.applyEmotionalModifier and
 * calculateRelationshipChange. The frozen reference is the original JS; the live
 * module computes both in Rust (relationshipEmotionalModifier,
 * relationshipChange). Inputs include missing, NaN, string and boundary values.
 * Results must match exactly (Object.is), including -0 and NaN.
 */
import { describe, it, expect } from 'vitest';
import { RelationshipEmotionSystem as RefSystem } from './reference/RelationshipEmotionSystem.js';
import { RelationshipEmotionSystem as LiveSystem } from '../../src/js/game/RelationshipEmotionSystem.js';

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

const CHANGES = [0, -0, NaN, undefined, null, '3', 0.5, 3.33, 12.5, -0.04, -2.25, -7.5, 100, -100];
const ACTIONS = ['unethical_choice', 'neglect', 'betrayal', 'help', 'support', 'financial_stress', 'gift', 'bogus', undefined];
const NPC_TYPES = ['romance', 'friend', undefined];
const PERSONALITIES = ['professional', 'casual', undefined];
const ROMANCE_OPTIONS = [undefined, { minEthics: 40 }, { minEthics: 0 }, { minEthics: 'x' }, {}];
const DAYS = [undefined, 0, 3, 7, 8, 9, 14, 15, 40, '9'];
const DEBTS = [undefined, 0, 4000, 5000, 5001, 1e9];

describe('RelationshipEmotionSystem parity', () => {
    it('emotional modifier matches the original JS across 400 seeds', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 2 + 7);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            const state = r() < 0.1
                ? {}
                : { trust: r() * 100, fear: r() * 100, anger: r() * 100 };
            const change = pick(CHANGES);
            const expected = ref.applyEmotionalModifier(change, state);
            const actual = live.applyEmotionalModifier(change, state);
            expect(Object.is(actual, expected), `seed ${seed}: ${actual} vs ${expected} for change ${change}`).toBe(true);
        }
    });

    it('relationship change matches the original JS across 500 seeded situations', () => {
        for (let seed = 1; seed <= 500; seed++) {
            const r = prng(seed * 8191);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            const action = pick(ACTIONS);
            const npc = {
                type: pick(NPC_TYPES),
                personality: pick(PERSONALITIES),
                romanceOptions: pick(ROMANCE_OPTIONS)
            };
            const ethics = Math.floor(r() * 101);
            const currentRel = r() < 0.1 ? undefined : Math.floor(r() * 101);
            const context = { daysSinceLastTalk: pick(DAYS), debt: pick(DEBTS) };
            const expected = ref.calculateRelationshipChange(action, { ...npc }, ethics, currentRel, { ...context });
            const actual = live.calculateRelationshipChange(action, { ...npc }, ethics, currentRel, { ...context });
            expect(Object.is(actual, expected), `seed ${seed}: ${actual} vs ${expected} for ${action} ${JSON.stringify(npc)} ethics ${ethics} rel ${currentRel} ${JSON.stringify(context)}`).toBe(true);
        }
    });
});
