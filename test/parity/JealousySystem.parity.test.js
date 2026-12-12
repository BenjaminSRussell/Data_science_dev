/**
 * Parity: JealousySystem.increaseJealousy and reduceJealousy. The frozen
 * reference is the original JS; the live module computes the new level and
 * threshold crossings in Rust (jealousyIncrease, jealousyReduce). Every
 * observable effect must match: the levels map, relationship writes, flags,
 * emotional-breakdown calls and the tracked relationship changes. Amounts
 * include missing, NaN, string and boundary values.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { JealousySystem as RefSystem } from './reference/JealousySystem.js';
import { JealousySystem as LiveSystem } from '../../src/js/game/social/JealousySystem.js';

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

function makeGameState() {
    const relationships = new Map([['ann', 60], ['bob', 10], ['cy', 90]]);
    const flags = new Map();
    const breakdowns = [];
    const npcManager = {
        getNPC: (id) => ({ id, name: `NPC ${id}` }),
        getRelationship: (id) => relationships.get(id),
        setRelationship: (id, v) => { relationships.set(id, v); },
        getNPCFlags: (id) => {
            if (!flags.has(id)) flags.set(id, {});
            return flags.get(id);
        },
        considerEmotionalBreakdown: (id, a, rel, reason) => { breakdowns.push([id, a, rel, reason]); }
    };
    return { npcManager, relationships, flags, breakdowns };
}

function snapshot(system, gs) {
    return {
        levels: Array.from(system.jealousyLevels.entries()),
        changes: Array.from(system.relationshipChanges.entries()),
        relationships: Array.from(gs.relationships.entries()),
        flags: Array.from(gs.flags.entries()),
        breakdowns: gs.breakdowns
    };
}

const AMOUNTS = [undefined, null, NaN, Infinity, -5, 0, 1, 2.5, 10, 25, 50, '5', '12', true, 1e9];
const NPCS = ['ann', 'bob', 'cy', 'dee'];

describe('JealousySystem increase/reduce parity', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('matches the original JS across 300 seeded sequences of increases and reduces', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.42);
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 7 + 3);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const refGs = makeGameState();
            const liveGs = makeGameState();
            const ref = new RefSystem(refGs);
            const live = new LiveSystem(liveGs);
            const steps = 6 + Math.floor(r() * 25);
            for (let i = 0; i < steps; i++) {
                const npc = pick(NPCS);
                if (r() < 0.6) {
                    const amount = pick(AMOUNTS);
                    ref.increaseJealousy(npc, amount);
                    live.increaseJealousy(npc, amount);
                } else {
                    const amount = pick(AMOUNTS);
                    ref.reduceJealousy(npc, amount);
                    live.reduceJealousy(npc, amount);
                }
            }
            expect(snapshot(live, liveGs)).toStrictEqual(snapshot(ref, refGs));
        }
    });

    it('crosses the 50 and 75 thresholds once each, as before', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const refGs = makeGameState();
        const liveGs = makeGameState();
        const ref = new RefSystem(refGs);
        const live = new LiveSystem(liveGs);
        for (const sys of [ref, live]) {
            sys.increaseJealousy('dee', 40);
            sys.increaseJealousy('dee', 20);
            sys.increaseJealousy('dee', 20);
            sys.increaseJealousy('dee', 20);
        }
        expect(snapshot(live, liveGs)).toStrictEqual(snapshot(ref, refGs));
        expect(liveGs.breakdowns.length).toBe(1);
    });
});
