/**
 * Parity: EventSystem.isNPCAvailable (#3058). The frozen reference is the original
 * JS; the live method hashes the "<npcId>:<day>" key and compares with the share in
 * Rust (eventNpcAvailable). JS keeps the guards (no effect, share >= 1, share <= 0)
 * and builds the key. Seeded NPC ids, days and shares, including the guard edges,
 * must give the same boolean.
 */
import { describe, it, expect } from 'vitest';
import { EventSystem as RefEvents } from './reference/EventSystem.js';
import { EventSystem as LiveEvents } from '../../src/js/game/events/EventSystem.js';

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

const SHARES = [undefined, null, NaN, -1, 0, 0.01, 0.3, 0.5, 0.99, 1, 1.5, Infinity, '0.5', 'x'];
const IDS = ['npc', 'Mara', 'Ødin', 'a', '', 'bo_7', 'emoji😀', 'undefined'];

function make(Cls, day, share) {
    const ev = new Cls(null);
    ev.gameState = { timeManager: { totalDays: day } };
    ev.todayEffects = share === undefined ? null : { day, npcAvailability: share };
    return ev;
}

describe('EventSystem.isNPCAvailable parity', () => {
    it('matches the original JS across seeded NPCs, days and shares', () => {
        const r = prng(58);
        for (let i = 0; i < 500; i++) {
            const day = Math.floor(r() * 1000);
            const share = r() < 0.8 ? Math.round(r() * 100) / 100 : SHARES[Math.floor(r() * SHARES.length)];
            const id = IDS[Math.floor(r() * IDS.length)];
            const ref = make(RefEvents, day, share);
            const live = make(LiveEvents, day, share);
            expect(live.isNPCAvailable(id)).toBe(ref.isNPCAvailable(id));
        }
    });

    it('matches on every guard edge and across a sweep of days', () => {
        for (const share of SHARES) {
            for (let day = 0; day < 400; day += 7) {
                for (const id of IDS) {
                    const ref = make(RefEvents, day, share);
                    const live = make(LiveEvents, day, share);
                    expect(live.isNPCAvailable(id)).toBe(ref.isNPCAvailable(id));
                }
            }
        }
    });

    it('treats a quiet day as available', () => {
        const ref = make(RefEvents, 5, undefined);
        const live = make(LiveEvents, 5, undefined);
        expect(live.isNPCAvailable('npc')).toBe(true);
        expect(ref.isNPCAvailable('npc')).toBe(true);
    });
});
