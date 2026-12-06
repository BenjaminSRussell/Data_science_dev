/**
 * Parity: the original AchievementSystem (frozen in reference/) and the
 * Rust-backed one must award the same achievements, in the same order, with
 * the same saved list, for random game states (missing, NaN, string, negative
 * and boundary values; pre-earned entries as strings and objects, duplicates).
 * Date.now is pinned so the earnedAt timestamps compare too.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as ref from './reference/AchievementSystem.js';
import * as rust from '../../src/js/game/AchievementSystem.js';

const NOW = 1_700_000_000_000;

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

const NUMS = [undefined, null, NaN, 0, 1, 2, 5, 6, 79.9, 80, 99, 364, 365, 9999.99, 10000, 10001, -3, Infinity, '7', ''];
const IDS = ref.ACHIEVEMENTS.map(a => a.id);

function makeState(r, pick) {
    const gs = {};
    if (r() < 0.9) gs.tasksCompleted = pick(NUMS);
    if (r() < 0.9) gs.rankIndex = pick(NUMS);
    if (r() < 0.9) gs.perfectScores = pick(NUMS);
    if (r() < 0.9) gs.totalEarned = pick(NUMS);
    if (r() < 0.7) gs.projectSystem = { completedProjects: pick([[], ['a'], ['a', 'b'], undefined]) };
    if (r() < 0.7) {
        const rel = {};
        const k = Math.floor(r() * 4);
        for (let i = 0; i < k; i++) rel[`npc${i}`] = pick(NUMS);
        gs.npcManager = { relationships: rel };
    }
    if (r() < 0.7) gs.crimeSystem = { crimesCommitted: pick(NUMS) };
    if (r() < 0.8) gs.timeManager = { totalDays: pick(NUMS) };
    if (r() < 0.6) {
        const list = [];
        const n = Math.floor(r() * 5);
        for (let i = 0; i < n; i++) {
            const id = pick(IDS.concat(['bogus', undefined, 7]));
            list.push(r() < 0.5 ? id : { id, day: 2, earnedAt: 1 });
        }
        gs.completedAchievements = list;
    }
    return gs;
}

describe('AchievementSystem parity (Rust rules vs original JS)', () => {
    let spy;
    beforeEach(() => { spy = vi.spyOn(Date, 'now').mockReturnValue(NOW); });
    afterEach(() => { spy.mockRestore(); });

    it('catalog ids, names and descriptions are identical', () => {
        expect(rust.ACHIEVEMENTS.map(({ id, name, description }) => ({ id, name, description })))
            .toStrictEqual(ref.ACHIEVEMENTS.map(({ id, name, description }) => ({ id, name, description })));
    });

    it('same awards and saved list for 3000 random states', () => {
        for (let seed = 1; seed <= 3000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const base = makeState(r, pick);
            const a = structuredClone(base);
            const b = structuredClone(base);
            const wantOut = ref.AchievementSystem.check(a);
            const gotOut = rust.AchievementSystem.check(b);
            expect(gotOut, `seed ${seed} awards`).toStrictEqual(wantOut);
            expect(b.completedAchievements, `seed ${seed} saved`).toStrictEqual(a.completedAchievements);
            // Second run changes nothing
            expect(rust.AchievementSystem.check(b), `seed ${seed} rerun`).toStrictEqual([]);
        }
    });

    it('normalize matches for random saved lists', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed + 5000);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const list = Array.from({ length: Math.floor(r() * 6) }, () => pick(IDS.concat([7, null, { id: 'x' }, undefined])));
            expect(rust.AchievementSystem.normalize(list)).toStrictEqual(ref.AchievementSystem.normalize(list));
        }
    });
});
