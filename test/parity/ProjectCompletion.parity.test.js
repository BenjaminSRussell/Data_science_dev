/**
 * Parity: the original ProjectSystem (frozen in reference/) and the
 * Rust-backed class complete the same random projects. The completion result
 * (XP grants, ethics change, reputation change, Data Points), the project
 * history and the game state must match exactly. Inputs cover falsy and
 * negative difficulty, negative and positive ethics, missing AI companions,
 * missing stage lists and luck values. Math.random is seeded per run because
 * refreshContracts() draws from it.
 */
import { describe, it, expect, vi } from 'vitest';
import * as ref from './reference/ProjectSystem.js';
import * as rust from '../../src/js/game/ProjectSystem.js';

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

const DIFF = [undefined, null, NaN, 0, 1, 2, 2.5, 3, 4.5, 7];
const ETHICS = [undefined, null, 'x', NaN, -100, -30, -5, -0.5, 0, 4, 25, 80];
const REWARD = [undefined, 0, 50, 1200.5];
const XP = [undefined, 0, 0.5, 1, 3, 12];
const LUCK = [undefined, 0, 4, 25, 100];
const SKILLS = ['Python', 'SQL', 'Statistics', 'Other', 'Unknown'];

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 2 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
        const xpReward = {};
        for (const skill of SKILLS.slice(0, Math.floor(r() * 4))) xpReward[skill] = pick(XP);
        const stageCount = Math.floor(r() * 4);
        steps.push({
            id: pick(['p1', 'p2', undefined, '']),
            difficulty: pick(DIFF),
            ethics: pick(ETHICS),
            reward: pick(REWARD),
            xpReward,
            stages: Array.from({ length: stageCount }, (_, k) => ({ name: `s${k}`, maxProgress: 10 })),
            hasStages: r() < 0.8,
            luck: pick(LUCK),
            hasAi: r() < 0.7,
            hasStats: r() < 0.9,
            rngSeed: Math.floor(r() * 1e6) + 1
        });
    }
    return steps;
}

function run(mod, steps) {
    const out = [];
    for (const s of steps) {
        let seed = s.rngSeed;
        const rnd = vi.spyOn(Math, 'random').mockImplementation(() => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        });
        const log = [];
        const gs = {
            money: 0,
            reputation: 0,
            timeManager: { totalDays: 1 },
            aiSystem: s.hasAi ? { dataPoints: 0 } : null,
            characterStats: s.hasStats ? {
                stats: { luck: s.luck, python: 0, sql: 0, statistics: 0, other: 0 },
                addExperience: (id, amount) => { log.push(['xp', id, amount]); return { leveled: false }; },
                modifyEthics: e => { log.push(['ethics', e]); }
            } : undefined
        };
        const sys = new mod.ProjectSystem(gs);
        sys.activeProject = {
            id: s.id,
            title: 'T',
            difficulty: s.difficulty,
            ethics: s.ethics,
            reward: s.reward,
            xpReward: s.xpReward,
            stages: s.hasStages ? s.stages : undefined
        };
        const result = sys.completeProject();
        out.push({ result, log, completed: sys.completedProjects, history: sys.projectHistory, money: gs.money, rep: gs.reputation, ai: gs.aiSystem, active: sys.activeProject });
        rnd.mockRestore();
    }
    return out;
}

describe('ProjectSystem completion parity (Rust rules vs original JS)', () => {
    it('same completion results and state for 2000 random sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });
});
