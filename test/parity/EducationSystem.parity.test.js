/**
 * Parity: random game states and operation sequences through the original JS
 * EducationSystem (frozen in reference/) and the Rust/WASM-backed one. Every
 * return value, the player's progress, the game state and every call into
 * other systems (stats, news, toasts) must stay identical.
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/EducationSystem.js';
import * as rust from '../../src/js/game/EducationSystem.js';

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

const COURSES = ['python_101', 'sql_101', 'stats_201', 'ml_intro', 'python_201', 'advanced_ml', 'deep_learning', 'ethics_ai'];
// Prototype-named ids ('toString', '__proto__') are NOT ported: see the PR
const IDS = [...COURSES, ...COURSES, 'nope', '', undefined, null, 5, 'PYTHON_101'];
const DEGREES = ['bootcamp', 'bachelors', 'masters', 'phd', '', undefined];
const MONEY = [0, 499, 500, 999.5, 1000, 2500, 3000, 1e6, -10, NaN, undefined, null, '2000'];

function fixture(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const calls = [];
    const gameState = {
        money: pick(MONEY),
        reputation: pick([0, 15, undefined, '7']),
        characterStats: r() < 0.8 ? { addExperience: (stat, xp) => calls.push(['xp', stat, xp]) } : undefined,
        newsManager: r() < 0.7 ? { addNews: n => calls.push(['news', n]) } : undefined,
        showToast: r() < 0.6 ? (msg, kind) => calls.push(['toast', msg, kind]) : undefined
    };
    const ops = Array.from({ length: 18 }, () => {
        const k = Math.floor(r() * 12);
        if (k <= 1) return ['canEnroll', pick(IDS)];
        if (k <= 3) return ['enroll', pick(IDS)];
        if (k <= 6) return ['completeCourse', pick(IDS)];
        if (k === 7) return ['checkDegrees', pick([undefined, { silent: true }, { silent: false }, {}])];
        if (k === 8) return [pick(['applyDegreeReward', 'hasDegree']), pick(DEGREES)];
        if (k === 9) return ['requiredCorrect', pick([0, 1, 2, 3, 4, 5, 7, 10, 13, -3, NaN, undefined, null, '6', 2.5, Infinity])];
        if (k === 10) return ['calculateCourseReward', { id: pick(IDS) }];
        return ['fromJSON', r() < 0.15 ? pick([null, 'x', 3]) : {
            completedCourses: pick([undefined, 'x', [], Array.from({ length: Math.floor(r() * 9) }, () => pick(IDS))]),
            degrees: pick([undefined, null, {
                bootcamp: pick([{ acquired: true }, { acquired: 'yes' }, null, 3]),
                masters: { acquired: r() < 0.5 },
                phd: { acquired: true }
            }])
        }];
    });
    return { gameState, ops, calls };
}

function run(mod, seed) {
    const f = fixture(seed);
    const E = mod.EducationSystem;
    const edu = new E(f.gameState);
    const out = [];
    for (const [op, arg] of f.ops) {
        try {
            if (op === 'requiredCorrect') out.push(E.requiredCorrect(arg));
            else out.push(edu[op](arg));
        } catch (e) {
            out.push(`throws ${e.constructor.name}`);
        }
        const { characterStats, newsManager, showToast, ...plain } = f.gameState;
        out.push(JSON.parse(JSON.stringify(edu.toJSON())), plain, [characterStats, newsManager, showToast].map(Boolean));
    }
    return { out, calls: f.calls };
}

describe('EducationSystem parity (JS original vs Rust/WASM)', () => {
    it('same catalogs, constants and key order', () => {
        const a = new js.EducationSystem({});
        const b = new rust.EducationSystem({});
        expect(JSON.stringify(b.courses)).toBe(JSON.stringify(a.courses));
        expect(JSON.stringify(b.degrees)).toBe(JSON.stringify(a.degrees));
        expect(rust.EducationSystem.PASS_RATIO).toBe(js.EducationSystem.PASS_RATIO);
        expect(JSON.stringify(rust.EducationSystem.DEGREE_REWARDS)).toBe(JSON.stringify(js.EducationSystem.DEGREE_REWARDS));
        // Each instance gets its own copy, as before
        expect(new rust.EducationSystem({}).courses.python_101).not.toBe(b.courses.python_101);
    });

    it('random game states and operation sequences', () => {
        for (let seed = 1; seed <= 4000; seed++) {
            const a = run(js, seed);
            const b = run(rust, seed);
            if (JSON.stringify(b) !== JSON.stringify(a)) expect(b, `seed ${seed}`).toEqual(a);
            else expect(b).toEqual(a);
        }
    });

    it('pass marks for every exam size', () => {
        for (let n = -5; n <= 200; n += 0.5) {
            expect(rust.EducationSystem.requiredCorrect(n), String(n)).toBe(js.EducationSystem.requiredCorrect(n));
        }
        // Just past each boundary, where the 1e-9 tolerance decides the mark
        for (let k = 1; k <= 60; k++) {
            for (const d of [-2e-9, -1e-10, 0, 1e-12, 1e-10, 1e-9, 3e-9]) {
                const n = k / 0.6 + d;
                expect(rust.EducationSystem.requiredCorrect(n), String(n)).toBe(js.EducationSystem.requiredCorrect(n));
            }
        }
    });

    it('every course x completed-set x wallet', () => {
        for (let mask = 0; mask < 256; mask += 1) {
            const done = COURSES.filter((_, i) => mask & (1 << i));
            for (const money of [0, 500, 1000, 2500, 1e6]) {
                for (const id of COURSES) {
                    const a = new js.EducationSystem({ money, reputation: 0 });
                    const b = new rust.EducationSystem({ money, reputation: 0 });
                    a.completedCourses = [...done];
                    b.completedCourses = [...done];
                    expect([b.enroll(id), b.gameState, b.checkDegrees({ silent: true })])
                        .toEqual([a.enroll(id), a.gameState, a.checkDegrees({ silent: true })]);
                }
            }
        }
    });
});
