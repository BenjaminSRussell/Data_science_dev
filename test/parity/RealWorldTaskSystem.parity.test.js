/**
 * Parity: RealWorldTaskSystem (port item 25). The workflow a draw picks, which step a click
 * completes (snapping corrupt indices), when a task is done, the history cap and progress now
 * come from Rust/WASM (real_world_tasks.rs). The frozen pre-port class and the live one must
 * generate, step through and finish the same tasks, with the same rewards and history.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { RealWorldTaskSystem, JOB_CATEGORY_ROLES } from '../../src/js/game/work/RealWorldTaskSystem.js';
import { ReferenceRealWorldTaskSystem } from './reference/RealWorldTaskSystem.js';
import { JOB_CATEGORIES } from '../../src/js/game/JobSystem.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const ODD_STEPS = [NaN, undefined, null, -1, -0, 99, '1', 'x', 1.5, Infinity];

function makeState(log) {
    return {
        money: 1000, reputation: 10,
        characterStats: { addExperience: (s, x) => log.push(['xp', s, x]) },
    };
}

const jobIds = () => [
    ...Object.keys(JOB_CATEGORY_ROLES || {}),
    ...(Array.isArray(JOB_CATEGORIES) ? JOB_CATEGORIES.map((c) => c.id) : Object.keys(JOB_CATEGORIES || {})),
    'unknown_job',
];

function run(Sys, seed, jobs) {
    const r = prng(seed);
    const log = [];
    const state = makeState(log);
    const sys = new Sys(state);
    const seen = [];
    for (let t = 0; t < 40; t++) {
        const job = jobs[Math.floor(r() * jobs.length)];
        const task = sys.generateTask(job, { inUniversityLab: r() < 0.5 });
        let started;
        try { started = sys.startTask(task, { inUniversityLab: r() < 0.5 }); } catch (e) { started = `throws ${e.message}`; }
        seen.push(['start', task?.type ?? null, started ? 'ok' : started]);
        if (!sys.currentTask) continue;
        if (r() < 0.3) sys.currentTask.currentStep = ODD_STEPS[Math.floor(r() * ODD_STEPS.length)];
        if (r() < 0.2 && sys.currentTask.steps.length) sys.currentTask.steps[0].completed = true;
        for (let k = 0; k < 12 && sys.currentTask; k++) {
            seen.push(['progress', sys.getTaskProgress(), sys.getCurrentStepVisual()]);
            let res;
            try { res = sys.completeStep(); } catch (e) { res = `throws ${e.message}`; }
            seen.push(['step', typeof res === 'string' ? res : res?.type ?? null, sys.currentTask?.currentStep ?? null]);
            if (typeof res === 'string') { sys.currentTask = null; break; }
        }
    }
    const clean = (x) => JSON.parse(JSON.stringify(x));
    return { seen, log, money: state.money, reputation: state.reputation,
        history: clean(sys.taskHistory.map((h) => [h.type, h.currentStep, h.steps.map((s) => s.completed)])) };
}

describe('RealWorldTaskSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('generates, steps and finishes the same tasks over seeded runs', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
        const jobs = jobIds();
        for (let i = 0; i < 60; i++) {
            const out = [RealWorldTaskSystem, ReferenceRealWorldTaskSystem].map((Sys) => {
                vi.spyOn(Math, 'random').mockImplementation(prng(25000 + i));
                const res = run(Sys, 25500 + i, jobs);
                vi.restoreAllMocks();
                vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
                return res;
            });
            expect(out[0], `run ${i}`).toStrictEqual(out[1]);
        }
    });

    it('caps history the same way', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1);
        const out = [RealWorldTaskSystem, ReferenceRealWorldTaskSystem].map((Sys) => {
            const sys = new Sys(makeState([]));
            for (let n = 0; n < 130; n++) {
                sys.currentTask = { type: `t${n}`, steps: [], startedAt: 0, reward: null };
                sys.completeTask();
            }
            return sys.taskHistory.map((h) => h.type);
        });
        expect(out[0]).toStrictEqual(out[1]);
        expect(out[0].length).toBe(100);
    });
});
