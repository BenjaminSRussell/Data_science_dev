/**
 * Parity: NewsManager.rollProbability. The frozen reference is the original JS;
 * the live module computes the rolled probability in Rust (newsRollProbability).
 * Table probabilities include missing, NaN, string and out-of-range values, and
 * competition settings include missing, zero, negative and extreme values.
 * Results must match exactly (Object.is), including NaN.
 */
import { describe, it, expect } from 'vitest';
import { NewsManager as RefNews } from './reference/NewsManager.js';
import { NewsManager as LiveNews } from '../../src/js/game/NewsManager.js';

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

const IDS = ['competitor_steal', 'referral_bonus', 'market_dip', 'unknown'];
const PROBS = [undefined, null, NaN, 0, 0.04, 0.3, 1, 2.5, -0.5, '0.2', 'abc', Infinity];
const COMPETITION = [undefined, 'high', 0, 25, 50, 100, 150, -20, 1e9];

function gameStateFor(competition) {
    if (competition === undefined) return {};
    return { gameplaySettings: { settings: { difficulty: { competition } } } };
}

describe('NewsManager.rollProbability parity', () => {
    it('matches the original JS across 500 seeded events and settings', () => {
        for (let seed = 1; seed <= 500; seed++) {
            const r = prng(seed * 3371);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const event = { id: pick(IDS), probability: pick(PROBS) };
            const competition = pick(COMPETITION);
            const ref = new RefNews(gameStateFor(competition));
            const live = new LiveNews(gameStateFor(competition));
            const expected = ref.rollProbability(event);
            const actual = live.rollProbability(event);
            expect(Object.is(actual, expected), `seed ${seed}: ${actual} vs ${expected} for ${JSON.stringify(event)} competition ${competition}`).toBe(true);
        }
    });

    it('treats a missing event as probability 0, as before', () => {
        expect(Object.is(new LiveNews({}).rollProbability(undefined), new RefNews({}).rollProbability(undefined))).toBe(true);
    });
});
