/**
 * Parity: DemandingBossSystem.evaluateTask and difficultyFactor. The frozen
 * reference is the original JS; the live class takes the satisfaction change
 * and the clamp from Rust (bossSatisfactionChange, bossSatisfactionAfter) and
 * keeps the coercions in JS. Seeded task outcomes with edge qualities, truthy
 * on-time values and odd difficulties must give the same result objects and the
 * same satisfaction, compared with Object.is and toStrictEqual.
 */
import { describe, it, expect } from 'vitest';
import { DemandingBossSystem as RefBoss } from './reference/DemandingBossSystem.js';
import { DemandingBossSystem as LiveBoss } from '../../src/js/game/work/DemandingBossSystem.js';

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

const QUALITIES = [undefined, null, '85', '', NaN, 0, 59.9, 60, 79.99, 80, 100, 150, -20];
const ONTIME = [true, false, 1, 0, '', 'yes', null, undefined];
const DIFFICULTIES = [undefined, null, 0, -4, 1, 20, 33.3, 50, 77, 100, 150, NaN, '70', {}, 'hard'];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('DemandingBossSystem.evaluateTask parity', () => {
    it('returns the same results and satisfaction as the original JS across 300 seeded sequences', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 17 + 3);
            const ref = new RefBoss(null);
            const live = new LiveBoss(null);
            const start = r() < 0.2 ? Math.floor(r() * 101) : r() * 100;
            ref.satisfaction = start;
            live.satisfaction = start;
            const steps = 3 + Math.floor(r() * 12);
            for (let i = 0; i < steps; i++) {
                const q = r() < 0.6 ? r() * 120 - 10 : pick(r, QUALITIES);
                const onTime = r() < 0.5 ? Math.floor(r() * 2) === 1 : pick(r, ONTIME);
                const difficulty = pick(r, DIFFICULTIES);
                const task = r() < 0.1 ? undefined : { difficulty };
                const a = ref.evaluateTask(task, q, onTime);
                const b = live.evaluateTask(task, q, onTime);
                expect(b).toStrictEqual(a);
                expect(Object.is(live.satisfaction, ref.satisfaction)).toBe(true);
            }
        }
    });

    it('difficultyFactor matches the original JS on a grid of difficulties and swings', () => {
        const swings = [-40, -25, -1, 0, 1, 15, 40];
        for (const d of DIFFICULTIES) {
            for (const c of swings) {
                const task = { difficulty: d };
                expect(Object.is(LiveBoss.difficultyFactor(task, c), RefBoss.difficultyFactor(task, c))).toBe(true);
            }
        }
        expect(Object.is(LiveBoss.difficultyFactor(undefined, 5), RefBoss.difficultyFactor(undefined, 5))).toBe(true);
    });

    it('seeded random grid of qualities, on-time flags and difficulties agrees exactly', () => {
        const r = prng(9001);
        for (let i = 0; i < 2000; i++) {
            const q = r() * 120 - 10;
            const onTime = r() < 0.5;
            const d = r() * 140 - 10;
            const start = r() * 100;
            const ref = new RefBoss(null);
            const live = new LiveBoss(null);
            ref.satisfaction = start;
            live.satisfaction = start;
            expect(live.evaluateTask({ difficulty: d }, q, onTime)).toStrictEqual(
                ref.evaluateTask({ difficulty: d }, q, onTime)
            );
        }
    });
});
