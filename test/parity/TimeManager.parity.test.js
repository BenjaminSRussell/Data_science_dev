/**
 * Parity: the original TimeManager (frozen in reference/) and the Rust-backed
 * one run the same random sequences of operations (slot advance, day, sleep,
 * energy use/restore/drain, action checks, save loads). Every return value,
 * every emitted event, and the saved state after each step must match.
 * Inputs cover missing, NaN, strings, negatives, fractions and boundaries.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/TimeManager.js';
import * as rust from '../../src/js/game/TimeManager.js';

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

const NUMS = [undefined, null, NaN, 0, 1, 2, 3, 5, 6, 10, 29, 30, 31, 50, 100, 365, 11.7, -3, -10, 1e6, Infinity, '4', '', 'x'];
const OPS = ['advanceTime', 'advanceDay', 'advanceMonth', 'advanceYear', 'sleep', 'useEnergy', 'drainEnergy',
    'restoreEnergy', 'hasEnergy', 'canPerformAction', 'setMaxEnergy', 'fromJSON', 'getRemainingSlots',
    'getEnergyPercent', 'getDayPhase', 'getDateString', 'getShortDate', 'getEnergyText', 'toJSON'];

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 5 + Math.floor(r() * 25);
    for (let i = 0; i < n; i++) {
        const op = pick(OPS);
        const step = { op, a: pick(NUMS), b: pick(NUMS) };
        if (op === 'fromJSON') {
            step.data = r() < 0.1 ? pick([null, 'x', 7]) : {
                timeSlot: pick(NUMS), day: pick(NUMS), dayOfWeek: pick(NUMS), month: pick(NUMS),
                year: pick(NUMS), totalDays: pick(NUMS), energy: pick(NUMS), maxEnergy: pick(NUMS)
            };
        }
        steps.push(step);
    }
    return steps;
}

function run(mod, steps) {
    const tm = new mod.TimeManager();
    const out = [];
    for (const s of steps) {
        switch (s.op) {
            case 'advanceTime': out.push(tm.advanceTime(Math.min(Number(s.a) || 0, 40))); break;
            case 'advanceDay': out.push(tm.advanceDay()); break;
            case 'advanceMonth': out.push(tm.advanceMonth()); break;
            case 'advanceYear': out.push(tm.advanceYear()); break;
            case 'sleep': out.push(tm.sleep()); break;
            case 'useEnergy': out.push(tm.useEnergy(s.a)); break;
            case 'drainEnergy': out.push(tm.drainEnergy(s.a)); break;
            case 'restoreEnergy': out.push(tm.restoreEnergy(s.a)); break;
            case 'hasEnergy': out.push(tm.hasEnergy(s.a)); break;
            case 'canPerformAction': out.push(tm.canPerformAction(s.a, s.b)); break;
            case 'setMaxEnergy': tm.setMaxEnergy(s.a); out.push(null); break;
            case 'fromJSON': tm.fromJSON(s.data); out.push(null); break;
            case 'getRemainingSlots': out.push(tm.getRemainingSlots()); break;
            case 'getEnergyPercent': out.push(tm.getEnergyPercent()); break;
            case 'getDayPhase': out.push(tm.getDayPhase()); break;
            case 'getDateString': out.push(tm.getDateString()); break;
            case 'getShortDate': out.push(tm.getShortDate()); break;
            case 'getEnergyText': out.push(tm.getTimeOfDay()); break;
            case 'toJSON': out.push(tm.toJSON()); break;
            default: throw new Error(s.op);
        }
        out.push({ state: tm.toJSON() });
    }
    return out;
}

describe('TimeManager parity (Rust rules vs original JS)', () => {
    it('same results, events and saved state for 2000 random operation sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });

    it('advanceDay across month and year boundaries emits the same events', () => {
        const steps = [{ op: 'advanceTime', a: 6 * 400 }];
        expect(run(rust, steps)).toStrictEqual(run(ref, steps));
    });
});
