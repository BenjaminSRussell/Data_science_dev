/**
 * Parity: TaskSystem.getDifficultyForRank (#3048) and the potential reward set in
 * createTaskFromTemplate (#3049). The frozen reference is the original JS; the
 * live methods do the rank clamp, the rounding and the reward sum in Rust
 * (taskDifficultyForRank, taskPotentialReward) and keep the rank and template
 * reads in JS. Math.random and Date.now are pinned, so the whole created task
 * must match the original exactly.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { TaskSystem as RefTasks } from './reference/TaskSystem.js';
import { TaskSystem as LiveTasks } from '../../src/js/game/TaskSystem.js';
import { COMPREHENSIVE_DATA_SCIENCE_TASKS } from '../../src/js/data/comprehensive_datascience_tasks.js';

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

const RANK_INDEXES = [undefined, null, NaN, -5, -0, 0, 0.5, 1, 2.25, 3, 4.9, 5, 6, 6.0001, 7, 99, Infinity, -Infinity, '3', 'x', {}];
const DIFFICULTIES = [undefined, 0, 1, 2.5, 4, 7, 9.7, '4', 'bad', -3];

afterEach(() => {
    vi.restoreAllMocks();
});

describe('TaskSystem.getDifficultyForRank parity (#3048)', () => {
    it('matches the original JS on edge and seeded rank indexes', () => {
        const r = prng(12);
        const ranks = [...RANK_INDEXES];
        for (let i = 0; i < 500; i++) ranks.push(r() * 12 - 3);
        const ref = new RefTasks({});
        const live = new LiveTasks({});
        for (const rank of ranks) {
            expect(Object.is(live.getDifficultyForRank(rank), ref.getDifficultyForRank(rank))).toBe(true);
        }
    });
});

describe('TaskSystem potential reward parity (#3049)', () => {
    it('createTaskFromTemplate builds the same task across 200 seeded rank and template cases', () => {
        for (let seed = 1; seed <= 200; seed++) {
            const r = prng(seed * 41 + 5);
            const multiplier = r() < 0.1 ? undefined : r() * 4;
            const rank = { salaryMultiplier: multiplier };
            const template = { ...COMPREHENSIVE_DATA_SCIENCE_TASKS[Math.floor(r() * COMPREHENSIVE_DATA_SCIENCE_TASKS.length)] };
            if (r() < 0.5) template.difficulty = DIFFICULTIES[Math.floor(r() * DIFFICULTIES.length)];

            const build = (System) => {
                const seq = prng(seed * 97);
                vi.spyOn(Math, 'random').mockImplementation(seq);
                vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
                const gs = { currentRank: rank, characterStats: null, reputation: 0 };
                const sys = new System(gs);
                const task = sys.createTaskFromTemplate(template, { name: 'Test Boss', mood: 'neutral' });
                vi.restoreAllMocks();
                return task;
            };

            const ref = build(RefTasks);
            const live = build(LiveTasks);
            expect(live.potentialReward).toBe(ref.potentialReward);
            expect(Object.is(live.potentialReward, ref.potentialReward)).toBe(true);
            expect(live).toStrictEqual(ref);
        }
    });
});
