/**
 * Parity: EmotionalBreakdownSystem.checkRecentRelationshipDrop. The frozen
 * reference is the original JS; the live method sums the pruned deltas in Rust
 * (recentNetLoss) and keeps the pruning and the stored list in JS. Sequences of
 * recorded changes with mixed signs, zeros and gaps in time, checked at several
 * clock values, must return the same loss and leave the same stored events.
 */
import { describe, it, expect } from 'vitest';
import { EmotionalBreakdownSystem as RefSystem } from './reference/EmotionalBreakdownSystem.js';
import { EmotionalBreakdownSystem as LiveSystem } from '../../src/js/game/dialogue/EmotionalBreakdownSystem.js';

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

function build(System, clock) {
    const sys = new System({ npcManager: { relationships: {} } });
    sys.now = () => clock.t;
    return sys;
}

describe('EmotionalBreakdownSystem.checkRecentRelationshipDrop parity', () => {
    it('returns the same recent loss and stored events as the original JS across 300 seeded sequences', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 29 + 6);
            const refClock = { t: 5_000_000 };
            const liveClock = { t: 5_000_000 };
            const ref = build(RefSystem, refClock);
            const live = build(LiveSystem, liveClock);
            const steps = 3 + Math.floor(r() * 14);
            for (let i = 0; i < steps; i++) {
                const step = Math.floor(r() * 6 * 60 * 1000);
                refClock.t += step;
                liveClock.t += step;
                const npc = r() < 0.8 ? 'ann' : 'bob';
                const delta = r() < 0.1 ? 0 : Math.floor(r() * 25) - 12;
                ref.recordRelationshipChange(npc, delta, 50);
                live.recordRelationshipChange(npc, delta, 50);
                expect(live.checkRecentRelationshipDrop(npc)).toStrictEqual(ref.checkRecentRelationshipDrop(npc));
                expect(Array.from(live.relationshipEvents.entries())).toStrictEqual(
                    Array.from(ref.relationshipEvents.entries())
                );
            }
        }
    });
});
