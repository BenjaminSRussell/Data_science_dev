/**
 * Parity: WorldEvolutionSystem climate schedule and business health step. The
 * frozen reference is the original JS; the live module computes the schedule,
 * the health change, the clamp, closure and layoff count in Rust. Math.random
 * is pinned to the same seeded sequence for both runs, so events, business
 * state and world state must match exactly.
 */
import { describe, it, expect, vi } from 'vitest';
import { WorldEvolutionSystem as RefSystem } from './reference/WorldEvolutionSystem.js';
import { WorldEvolutionSystem as LiveSystem } from '../../src/js/game/WorldEvolutionSystem.js';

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

function withRandom(seed, fn) {
    const spy = vi.spyOn(Math, 'random').mockImplementation(prng(seed));
    try {
        return fn();
    } finally {
        spy.mockRestore();
    }
}

const CLIMATES = ['stable', 'boom', 'recession', 'depression'];
const TYPES = ['tech', 'startup', 'retail', 'consulting', 'analytics', 'other'];
const IDS = ['techcorp', 'datadynamics', 'local_coffee', 'startup_alpha', 'consulting_firm', 'new_one'];

function world(seed) {
    const r = prng(seed * 9173);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const week = Math.floor(r() * 61); // 0..60 hits every cycle multiple
    const climate = pick(CLIMATES);
    const businesses = [];
    for (let k = 0; k < 4; k++) {
        const healthRoll = r();
        const health = healthRoll < 0.1 ? 0 : healthRoll < 0.2 ? 30 : healthRoll < 0.25 ? 100 : Math.round(r() * 10000) / 100;
        businesses.push({
            id: pick(IDS),
            name: `Business ${k}`,
            type: pick(TYPES),
            health,
            employees: r() < 0.15 ? 0 : Math.floor(r() * 400),
            closed: r() < 0.1
        });
    }
    return { week, climate, businesses };
}

function cloneBusiness(b) {
    return { ...b };
}

describe('WorldEvolutionSystem parity', () => {
    it('climate schedule matches the original JS across 400 worlds', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const s = world(seed);
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            for (const sys of [ref, live]) {
                sys.worldState.week = s.week;
                sys.worldState.economicClimate = s.climate;
            }
            withRandom(seed, () => ref.updateEconomicClimate());
            withRandom(seed, () => live.updateEconomicClimate());
            expect(live.worldState, `seed ${seed}`).toStrictEqual(ref.worldState);
        }
    });

    it('business health, closure and layoffs match the original JS across 400 worlds', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const s = world(seed);
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            for (const sys of [ref, live]) {
                sys.worldState.week = s.week;
                sys.worldState.economicClimate = s.climate;
            }
            s.businesses.forEach((b, k) => {
                const refBiz = cloneBusiness(b);
                const liveBiz = cloneBusiness(b);
                const rounds = seed * 10 + k;
                const expected = withRandom(rounds, () => ref.updateBusinessHealth(refBiz));
                const actual = withRandom(rounds, () => live.updateBusinessHealth(liveBiz));
                expect(actual, `seed ${seed} business ${k}`).toStrictEqual(expected);
                expect(liveBiz, `seed ${seed} business ${k}`).toStrictEqual(refBiz);
                expect(live.worldState, `seed ${seed} business ${k}`).toStrictEqual(ref.worldState);
            });
        }
    });
});

describe('WorldEvolutionSystem.updateUnemploymentRate parity', () => {
    it('matches the original JS across 400 rosters', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const r = prng(seed * 6007);
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            const count = Math.floor(r() * 7); // 0..6 businesses, including none
            const roster = [];
            for (let k = 0; k < count; k++) {
                roster.push({
                    id: `b${k}`,
                    name: `Business ${k}`,
                    type: 'tech',
                    health: 50,
                    employees: r() < 0.1 ? 0 : Math.floor(r() * 600),
                    closed: r() < 0.3,
                    spawned: r() < 0.3
                });
            }
            const laidOff = r() < 0.3 ? 0 : Math.floor(r() * 400);
            for (const sys of [ref, live]) {
                sys.businesses = roster.map(b => ({ ...b }));
                sys.worldState.laidOff = laidOff;
            }
            ref.updateUnemploymentRate();
            live.updateUnemploymentRate();
            expect(live.worldState.unemploymentRate, `seed ${seed}`).toBe(ref.worldState.unemploymentRate);
        }
    });
});
