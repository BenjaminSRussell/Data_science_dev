/**
 * Parity: EmotionalBreakdownSystem.qualifyRelationshipChange. The frozen
 * reference is the original JS; the live method decides the trigger list in
 * Rust (breakdownTriggers) and keeps the recording and drop lookups in JS.
 * Sequences of changes over fixed clock values, with missing, NaN, string,
 * zero, and drop-threshold deltas, and every cause, must return the same
 * triggers and leave the same event, peak, rejection and betrayal state.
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

const DELTAS = [undefined, null, NaN, 0, -1, -3, -5, -8, -12, -30, 4, 10, '-6', 'x'];
const LEVELS = [undefined, null, NaN, 0, 10, 15, 19, 20, 21, 25, 40, 60, 80, '22'];
const CAUSES = [null, undefined, '', 'betrayal', 'rejection', 'jealousy', 'other'];
const NPCS = ['ann', 'bob', null];

function snapshot(sys) {
    return {
        events: Array.from(sys.relationshipEvents.entries()),
        peak: Array.from(sys.peakRelationship.entries()),
        rejections: Array.from(sys.rejections.entries()),
        betrayals: Array.from(sys.betrayals.entries())
    };
}

function build(System, clock) {
    const sys = new System({ npcManager: { relationships: { ann: 30, bob: 60 } } });
    sys.now = () => clock.t;
    return sys;
}

describe('EmotionalBreakdownSystem.qualifyRelationshipChange parity', () => {
    it('returns the same triggers and state as the original JS across 300 seeded sequences', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 23 + 2);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const refClock = { t: 1_000_000 };
            const liveClock = { t: 1_000_000 };
            const ref = build(RefSystem, refClock);
            const live = build(LiveSystem, liveClock);
            const steps = 4 + Math.floor(r() * 16);
            for (let i = 0; i < steps; i++) {
                const npc = pick(NPCS);
                const delta = r() < 0.2 ? pick(DELTAS) : Math.floor(r() * 30) - 20;
                const level = r() < 0.2 ? pick(LEVELS) : Math.floor(r() * 100);
                const cause = pick(CAUSES);
                const step = Math.floor(r() * 4 * 60 * 1000);
                refClock.t += step;
                liveClock.t += step;
                const refOut = ref.qualifyRelationshipChange(npc, delta, level, cause);
                const liveOut = live.qualifyRelationshipChange(npc, delta, level, cause);
                expect(liveOut).toStrictEqual(refOut);
                expect(snapshot(live)).toStrictEqual(snapshot(ref));
            }
        }
    });
});
