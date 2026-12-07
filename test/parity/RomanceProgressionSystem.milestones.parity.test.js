/**
 * Parity: RomanceProgressionSystem.increaseRelationship. The frozen reference is
 * the original JS; the live method sets the milestone flags in Rust
 * (romanceMilestones). Sequences of point changes across every stage and
 * missing / string / NaN / negative values must leave the same state and the
 * same return value (toStrictEqual).
 */
import { describe, it, expect } from 'vitest';
import { RomanceProgressionSystem as RefSystem } from './reference/RomanceProgressionSystem.js';
import { RomanceProgressionSystem as LiveSystem } from '../../src/js/game/romance/RomanceProgressionSystem.js';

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

const POINTS = [undefined, null, NaN, -30, 0, 1, 25, 49, 50, 51, 75, 99, 100, 101, 250, '20', 'x', Infinity];
const STAGES = ['none', 'dating', 'engaged', 'married', undefined];

function prepare(System, stage, points) {
    const sys = new System({});
    sys.relationshipStage = stage;
    sys.relationshipPoints = points;
    return sys;
}

describe('RomanceProgressionSystem.increaseRelationship parity', () => {
    it('matches the original JS across every stage and fixed point change', () => {
        for (const stage of STAGES) {
            for (const start of [0, 45, 99]) {
                for (const change of POINTS) {
                    const ref = prepare(RefSystem, stage, start);
                    const live = prepare(LiveSystem, stage, start);
                    expect(live.increaseRelationship(change)).toStrictEqual(ref.increaseRelationship(change));
                    expect(live.canStartDating).toStrictEqual(ref.canStartDating);
                    expect(live.canPropose).toStrictEqual(ref.canPropose);
                }
            }
        }
    });

    it('matches the original JS across 300 seeded sequences of changes', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 19 + 4);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const stage = pick(STAGES);
            const ref = prepare(RefSystem, stage, 0);
            const live = prepare(LiveSystem, stage, 0);
            const steps = 3 + Math.floor(r() * 10);
            for (let i = 0; i < steps; i++) {
                const change = r() < 0.2 ? pick(POINTS) : Math.floor(r() * 60) - 10;
                expect(live.increaseRelationship(change)).toStrictEqual(ref.increaseRelationship(change));
            }
            expect(live.canStartDating).toStrictEqual(ref.canStartDating);
            expect(live.canPropose).toStrictEqual(ref.canPropose);
            expect(live.relationshipPoints).toStrictEqual(ref.relationshipPoints);
        }
    });
});
