/**
 * Parity: the original ProjectSystem (frozen in reference/) and the
 * Rust-backed class run the same random idle-reminder checks and work ticks.
 * Return values and the project state after each step must match exactly.
 * Inputs cover missing and NaN day fields (older saves), reminder spacing
 * and negative or NaN work power. Work ticks stay far from stage completion
 * so the contract and reward side effects are not part of this comparison.
 */
import { describe, it, expect } from 'vitest';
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

const DAYS = [0, 1, 2, 3, 5, 9, 10, 12, 13, 15, 40, 1000, NaN, undefined, null, '7'];
const LAST = [undefined, NaN, null, 0, 3, 5, 10, 12, 13, 20, -4, Infinity];
const POWER = [undefined, null, NaN, -20, -1, 0, 0.5, 3, 10, 25, 1000, '4'];
const STAGE_NAMES = ['Scrape data', 'Clean data', 'Build model', 'Design UI', 'Report'];
const MULT = [0, 0.5, 1, 1.25, 2, 3.5];

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 5 + Math.floor(r() * 25);
    for (let i = 0; i < n; i++) {
        if (r() < 0.5) {
            steps.push({
                op: 'idle',
                day: pick(DAYS),
                lastWorked: pick(LAST),
                startDay: pick(LAST),
                lastReminder: pick(LAST)
            });
        } else {
            steps.push({
                op: 'work',
                power: pick(POWER),
                ai: pick([0, 0.5, 2]),
                errorCut: pick([0, 0.1, 0.3, 0.9]),
                hardware: pick(MULT),
                intel: pick([0, 1, 4]),
                stage: pick(STAGE_NAMES),
                rngSeed: Math.floor(r() * 1e6)
            });
        }
    }
    return steps;
}

function makeProject(mod, gs) {
    const sys = new mod.ProjectSystem(gs);
    sys.activeProject = {
        id: 'p1',
        title: 'Test project',
        stages: [
            { name: 'Scrape data', maxProgress: 1e12 },
            { name: 'Clean data', maxProgress: 1e12 },
            { name: 'Build model', maxProgress: 1e12 }
        ],
        currentStageIndex: 0,
        stageProgress: 0,
        totalProgress: 0,
        startTime: 0,
        startDay: 0,
        lastWorkedDay: 0
    };
    return sys;
}

function run(mod, steps) {
    const out = [];
    const gs = { timeManager: { totalDays: 0 }, aiSystem: null, hardwareManager: null };
    const sys = makeProject(mod, gs);
    for (const s of steps) {
        if (s.op === 'idle') {
            const p = sys.activeProject;
            p.lastWorkedDay = s.lastWorked;
            p.startDay = s.startDay;
            p.lastIdleReminderDay = s.lastReminder;
            out.push(sys.checkIdleWork(s.day));
        } else {
            gs.aiSystem = {
                processingPower: s.ai,
                modifiersForStage: () => ({ work: s.intel, errorCut: s.errorCut })
            };
            gs.hardwareManager = { getProductivityMultiplier: () => s.hardware };
            sys.activeProject.stages[sys.activeProject.currentStageIndex].name = s.stage;
            let seed = s.rngSeed;
            const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
            out.push(sys.workOnProject(s.power, rng));
        }
        out.push({ project: sys.activeProject });
    }
    return out;
}

describe('ProjectSystem parity (Rust rules vs original JS)', () => {
    it('same idle reminders and work ticks for 2000 random sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });
});
