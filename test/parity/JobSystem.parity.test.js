/**
 * Parity: the original JS JobSystem (frozen in reference/) and the Rust-backed
 * one run the same random sequences of operations on identical game states.
 * Every return value and the final state (money, weekly income, lifetime
 * earnings, reputation, XP grants, saved JSON) must match.
 *
 * Declared deviations: none for the paths the game uses. The parity inputs
 * cover NaN, undefined, null, infinities, negative and string values the
 * original's `|| 0` / `Number()` coercions handle.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as ref from './reference/JobSystem.js';
import * as rust from '../../src/js/game/JobSystem.js';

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

const REPS = [undefined, null, NaN, 0, 50, 99.9, 100, 299.99, 300, 600, 1200, 2500, 5000, 9e9, -5, '400'];
const STATS = [undefined, null, NaN, 0, -5, 0.4, 10, 25, 49.9, 50, 80, 200, 1e6];
const QUALS = [undefined, null, NaN, Infinity, -Infinity, -1, 0, 0.333, 0.5, 1, 2, '0.7', '', 'x'];
const BONUS = [0, 5, 25, -10, undefined, NaN];
const STAT_NAMES = ['intelligence', 'analytics', 'charisma', 'focus'];

/** Plain-data spec for a game state, so ref and rust start identically. */
function makeSpec(r, pick, taskIds) {
    const ops = [];
    const n = 6 + Math.floor(r() * 14);
    for (let i = 0; i < n; i++) {
        const k = r();
        const id = pick(taskIds.concat(['nope', undefined]));
        if (k < 0.08) ops.push({ op: 'available' });
        else if (k < 0.16) ops.push({ op: 'tasks' });
        else if (k < 0.22) ops.push({ op: 'current' });
        else if (k < 0.3) ops.push({ op: 'reach', id });
        else if (k < 0.38) ops.push({ op: 'skill', id });
        else if (k < 0.48) ops.push({ op: 'start', id });
        else if (k < 0.6) ops.push({ op: 'complete', id, q: pick(QUALS) });
        else if (k < 0.66) ops.push({ op: 'find', id });
        else if (k < 0.7) ops.push({ op: 'reward', id });
        else if (k < 0.74) ops.push({ op: 'repFor', id });
        else if (k < 0.78) ops.push({ op: 'workflowForTask', id });
        else if (k < 0.82) ops.push({ op: 'workflows' });
        else if (k < 0.9) ops.push({ op: 'setRep', rep: pick(REPS) });
        else if (k < 0.95) ops.push({ op: 'setStat', stat: pick(STAT_NAMES), value: pick(STATS) });
        else ops.push({ op: 'roundTrip' });
    }
    return {
        reputation: pick(REPS),
        stats: Object.fromEntries(STAT_NAMES.map(s => [s, pick(STATS)])),
        bonus: pick(BONUS),
        totalDays: pick([0, 3, undefined]),
        ops
    };
}

function build(mod, spec) {
    const xp = [];
    const stats = { ...spec.stats };
    const characterStats = {
        getStat: name => stats[name],
        getTotalBonuses: () => ({ clientPay: spec.bonus }),
        addExperience: (stat, amount) => xp.push([stat, amount])
    };
    const gs = {
        reputation: spec.reputation,
        money: 100,
        weeklyIncome: 0,
        totalEarned: 0,
        characterStats,
        timeManager: spec.totalDays === undefined ? undefined : { totalDays: spec.totalDays }
    };
    return { job: new mod.JobSystem(gs), gs, xp, stats };
}

function snapshot(run) {
    const { gs, xp, job } = run;
    return {
        reputation: gs.reputation,
        money: gs.money,
        weeklyIncome: gs.weeklyIncome,
        totalEarned: gs.totalEarned,
        xp,
        saved: job.toJSON()
    };
}

function execute(mod, spec) {
    const run = build(mod, spec);
    const out = [];
    for (const step of spec.ops) {
        const { job, gs, stats } = run;
        switch (step.op) {
            case 'available': out.push(job.getAvailableJobs()); break;
            case 'tasks': out.push(job.getAvailableTasks()); break;
            case 'current': out.push(job.updateCurrentJob()); break;
            case 'reach': {
                const t = job.findTask(step.id);
                out.push(t ? job.isTaskInReach(t) : null);
                break;
            }
            case 'skill': {
                const t = job.findTask(step.id);
                out.push(t ? job.getSkillFactor(t) : null);
                break;
            }
            case 'start': out.push(job.startTask(step.id)); break;
            case 'complete': out.push(job.completeTask(step.id, step.q)); break;
            case 'find': out.push(job.findTask(step.id)); break;
            case 'reward': out.push(job.describeTaskReward(step.id)); break;
            case 'repFor': {
                const t = job.findTask(step.id);
                out.push(t ? mod.JobSystem.reputationFor(t) : null);
                break;
            }
            case 'workflowForTask': out.push(job.workflowForTask(step.id)); break;
            case 'workflows': out.push(job.workflowsForCurrentJob({})); break;
            case 'setRep': gs.reputation = step.rep; out.push(null); break;
            case 'setStat': stats[step.stat] = step.value; out.push(null); break;
            case 'roundTrip': {
                const copy = new mod.JobSystem(gs);
                copy.fromJSON(JSON.parse(JSON.stringify(job.toJSON())));
                out.push(copy.toJSON());
                break;
            }
            default: throw new Error(`unknown op ${step.op}`);
        }
    }
    return { out, final: snapshot(run) };
}

describe('JobSystem parity (Rust rules vs original JS)', () => {
    let spy;
    beforeEach(() => { spy = vi.spyOn(Date, 'now').mockReturnValue(NOW); });
    afterEach(() => { spy.mockRestore(); });

    it('catalog data is identical', () => {
        expect(rust.JOB_CATEGORIES).toStrictEqual(ref.JOB_CATEGORIES);
    });

    it('same results and final state for 1500 random operation sequences', () => {
        const taskIds = Object.values(ref.JOB_CATEGORIES).flatMap(c => c.tasks.map(t => t.id));
        for (let seed = 1; seed <= 1500; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const spec = makeSpec(r, pick, taskIds);
            const want = execute(ref, spec);
            const got = execute(rust, spec);
            expect(got, `seed ${seed}`).toStrictEqual(want);
        }
    });

    it('reputation for each task matches at every quality', () => {
        for (const cat of Object.values(ref.JOB_CATEGORIES)) {
            for (const t of cat.tasks) {
                expect(rust.JobSystem.reputationFor(t)).toBe(ref.JobSystem.reputationFor(t));
            }
        }
        const odd = [
            { difficulty: 0 }, { difficulty: '3' }, { difficulty: 4, reputationReward: 9 },
            { difficulty: 4, reputationReward: -2 }, { difficulty: 4, reputationReward: '6' },
            { difficulty: 4, reputationReward: NaN }, {}, undefined
        ];
        for (const t of odd) {
            expect(rust.JobSystem.reputationFor(t)).toBe(ref.JobSystem.reputationFor(t));
        }
    });
});
