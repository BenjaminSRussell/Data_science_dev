/**
 * Parity: RomanceProgressionSystem.projectBonus. The frozen reference is the
 * original JS; the live method computes the bonus in Rust (romanceProjectBonus).
 * Difficulties include missing, zero, NaN, string, out-of-range and infinite
 * values; jobs and project fields include overlapping words. Results must
 * match exactly (Object.is via toStrictEqual).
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

const DIFFICULTIES = [undefined, null, 0, NaN, '7', 1, 2.5, 3, 5, 9.99, 10, 11, -2, Infinity, -Infinity, '', 'x'];
const JOBS = [undefined, '', 'Data Analyst', 'Software Engineer', 'nurse', 'Chef-in-Training'];
const PROJECTS = [
    {},
    { category: 'data', type: 'analysis', title: 'Dashboard for analysts' },
    { category: 'Software', type: 'engineering', title: 'Build a parser' },
    { title: 'Nursing rota tool', category: 'health' }
];

describe('RomanceProgressionSystem.projectBonus parity', () => {
    it('matches the original JS for every fixed difficulty, job and project', () => {
        for (const job of JOBS) {
            for (const difficulty of DIFFICULTIES) {
                for (const project of PROJECTS) {
                    const ref = new RefSystem({});
                    const live = new LiveSystem({});
                    ref.romancePartner = { job };
                    live.romancePartner = { job };
                    const p = { ...project, difficulty };
                    expect(live.projectBonus(p)).toStrictEqual(ref.projectBonus(p));
                }
            }
        }
    });

    it('matches the original JS across 300 seeded projects', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 17 + 9);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const project = {
                difficulty: r() < 0.1 ? pick(DIFFICULTIES) : Math.floor(r() * 120) / 10 - 1,
                ...pick(PROJECTS)
            };
            const job = pick(JOBS);
            const ref = new RefSystem({});
            const live = new LiveSystem({});
            ref.romancePartner = { job };
            live.romancePartner = { job };
            expect(live.projectBonus(project)).toStrictEqual(ref.projectBonus(project));
        }
    });
});
