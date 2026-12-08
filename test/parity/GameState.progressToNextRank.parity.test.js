/**
 * Parity: GameState.progressToNextRank (#3067). The frozen reference is the original JS;
 * the live getter takes the clamped share of the reputation span from Rust
 * (rankProgress). JS keeps the rank lookups and the no-next-rank guard. Seeded
 * reputations across every rank (including below the floor, above the ceiling and on the
 * top rank) must give the same progress (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { GameState as RefState } from './reference/GameState.js';
import { GameState as LiveState } from '../../src/js/game/GameState.js';
import { RANKS } from '../../src/js/data/ranks.js';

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

function progressAt(Cls, rankIndex, reputation) {
    const gs = new Cls();
    gs.rankIndex = rankIndex;
    gs.reputation = reputation;
    return gs.progressToNextRank;
}

describe('GameState.progressToNextRank parity', () => {
    it('matches the original JS on every rank across seeded reputations', () => {
        const r = prng(67);
        for (let i = 0; i < 400; i++) {
            const rankIndex = Math.floor(r() * RANKS.length);
            const top = RANKS[rankIndex]?.repRequired ?? 0;
            const reputation = Math.round((top - 50 + r() * 1200) * 100) / 100;
            expect(Object.is(progressAt(LiveState, rankIndex, reputation), progressAt(RefState, rankIndex, reputation))).toBe(true);
        }
    });

    it('agrees at the bounds of every rank span', () => {
        for (let rankIndex = 0; rankIndex < RANKS.length; rankIndex++) {
            const cur = RANKS[rankIndex].repRequired;
            const next = RANKS[rankIndex + 1]?.repRequired;
            const points = next === undefined ? [cur, cur + 1000] : [cur - 5, cur, (cur + next) / 2, next, next + 5];
            for (const reputation of points) {
                expect(Object.is(progressAt(LiveState, rankIndex, reputation), progressAt(RefState, rankIndex, reputation))).toBe(true);
            }
        }
    });
});
