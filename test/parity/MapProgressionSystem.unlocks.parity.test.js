/**
 * Parity for the map unlock and follower rules (FINISH item 15): the live checkMapUnlocks and
 * getNPCsThatFollow (Rust/WASM comparisons) must match the frozen pre-port rules over a seeded
 * spread of days, reputation, money and relationship values, including the boundaries.
 */
import { describe, it, expect } from 'vitest';
import { MapProgressionSystem } from '../../src/js/game/MapProgressionSystem.js';
import { referenceMidUnlock, referenceEndUnlock, referenceFollow, referenceWillFollow }
    from './reference/MapUnlockRules.js';

function rng(seed) {
    let x = seed >>> 0;
    return () => {
        x = (x * 1664525 + 1013904223) >>> 0;
        return x / 4294967296;
    };
}

const DAYS = [0, 29, 30, 31, 89, 90, 91];
const REP = [0, 99, 100, 101, 499, 500, 501];
const MONEY = [-5000, -1, 0, 9999, 10000, 10001];
const REL = [0, 70, 70.5, 71, 85, 85.5, 86, 100];

function reqs(r) {
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    return {
        mid: { days: pick([30, 90, undefined]), reputation: pick([100, 500, undefined]) },
        end: { days: pick([90, 180, undefined]), reputation: pick([500, 1000, undefined]), money: pick([10000, 0, undefined]) },
    };
}

describe('map unlock parity (Rust/WASM vs frozen reference)', () => {
    it('mid and end unlocks match the frozen rules over seeded state and requirements', () => {
        const r = rng(20261210);
        let checked = 0;
        for (let i = 0; i < 300; i++) {
            const rq = reqs(r);
            for (const d of DAYS) for (const rep of REP) for (const m of MONEY) {
                const sys = new MapProgressionSystem({
                    timeManager: { totalDays: d }, reputation: rep, money: m,
                });
                sys.mapData = { mid_game: { unlockRequirement: rq.mid }, end_game: { unlockRequirement: rq.end } };
                sys.unlockedMaps = [];
                const midLive = referenceMidUnlock(d, rep, rq.mid);
                const res = sys.checkMapUnlocks();
                // The first unlock the live code reports must match the frozen order: mid, then end.
                if (midLive) {
                    expect(res.map, JSON.stringify({ d, rep, m, rq })).toBe('mid_game');
                } else {
                    const endLive = referenceEndUnlock(d, rep, m, rq.end);
                    expect(res.map, JSON.stringify({ d, rep, m, rq })).toBe(endLive ? 'end_game' : undefined);
                }
                checked++;
            }
        }
        expect(checked).toBe(300 * DAYS.length * REP.length * MONEY.length);
    });

    it('follower candidates and willFollow match the frozen rules for every relationship and type', () => {
        for (const rel of REL) {
            for (const type of ['romance', 'friend']) {
                const npc = { id: `n${rel}-${type}`, type };
                const sys = new MapProgressionSystem({
                    npcManager: { getMetNPCs: () => [npc], getRelationship: () => rel },
                });
                const list = sys.getNPCsThatFollow();
                const candidate = referenceFollow(rel);
                if (!candidate) {
                    expect(list.length).toBe(0);
                } else {
                    expect(list.length).toBe(1);
                    expect(list[0].willFollow).toBe(referenceWillFollow(rel, type === 'romance'));
                }
            }
        }
    });
});
