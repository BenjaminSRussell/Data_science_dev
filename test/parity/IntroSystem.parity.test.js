/**
 * Parity: IntroSystem.weeklyPay and the intro video volume clamp. The rules now come from
 * Rust/WASM (introWeeklyPay, introVideoVolume, intro.rs). The frozen JS module
 * (reference/IntroSystem.js) and the live one must agree exactly (Object.is, so -0 and NaN
 * count) on seeded jobs, rolls and sound volumes, including missing fields, strings, NaN,
 * negatives, infinities and odd rand() results; rand() must be called the same number of times.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { IntroSystem } from '../../src/js/game/IntroSystem.js';
import { IntroSystem as RefIntroSystem } from './reference/IntroSystem.js';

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

const oneOf = (r, xs) => xs[Math.floor(r() * xs.length)];

const ODD_SALARIES = [0, -0, NaN, Infinity, -Infinity, '300', '$400', '', ' 25 ', '1e3', null, undefined, true, false, 7n, [], [150], {}];
const IDS = ['freelance', 'freelance', 'intern', 'junior_analyst', 'Freelance', undefined, null, 0];
const ODD_ROLLS = [0, 0.5, 0.999, 1, -1, 2, -0.5, NaN, Infinity, '0.1', 'x', '', undefined, null, true, {}, [0.2]];

function makeJob(r) {
    const kind = r();
    if (kind < 0.04) return null;
    if (kind < 0.06) return undefined;
    if (kind < 0.08) return {};
    let salary;
    const s = r();
    if (s < 0.5) salary = Math.floor(r() * 2001) - 500; // integers, odd ones make .5 ties
    else if (s < 0.75) salary = r() * 1500 - 100;
    else salary = oneOf(r, ODD_SALARIES);
    return { id: oneOf(r, IDS), salary };
}

function makeRoll(r) {
    const v = r() < 0.6 ? r() : oneOf(r, ODD_ROLLS);
    return v;
}

describe('IntroSystem.weeklyPay parity', () => {
    it('matches the frozen JS over seeded jobs and rolls', () => {
        const r = prng(1071);
        const hits = { zero: 0, salaried: 0, freelance: 0, tie: 0, nan: 0 };
        for (let i = 0; i < 5000; i++) {
            const job = makeJob(r);
            const roll = makeRoll(r);
            let refCalls = 0;
            let liveCalls = 0;
            const ref = RefIntroSystem.weeklyPay(job, () => { refCalls++; return roll; });
            const live = IntroSystem.weeklyPay(job, () => { liveCalls++; return roll; });
            expect(Object.is(live, ref), `job=${String(job && job.salary)}/${job && job.id} roll=${String(roll)}: ${live} vs ${ref}`).toBe(true);
            expect(liveCalls).toBe(refCalls);
            if (ref === 0) hits.zero++;
            else if (Number.isNaN(ref)) hits.nan++;
            else if (refCalls) {
                hits.freelance++;
                const raw = Math.max(0, Number(job.salary) || 0) * (0.5 + roll);
                if (raw - Math.floor(raw) === 0.5) hits.tie++;
            } else hits.salaried++;
        }
        // non-vacuity: every branch was exercised
        expect(hits.zero).toBeGreaterThan(200);
        expect(hits.salaried).toBeGreaterThan(500);
        expect(hits.freelance).toBeGreaterThan(500);
        expect(hits.tie).toBeGreaterThan(20);
        expect(hits.nan).toBeGreaterThan(10);
    });

    it('matches with the default Math.random roll', () => {
        const spy = vi.spyOn(Math, 'random');
        const r = prng(42);
        for (let i = 0; i < 500; i++) {
            const v = r();
            const job = { id: 'freelance', salary: Math.floor(r() * 1000) };
            spy.mockReturnValue(v);
            expect(IntroSystem.weeklyPay(job)).toBe(RefIntroSystem.weeklyPay(job));
        }
        spy.mockRestore();
    });
});

describe('IntroSystem.showIntro video volume parity', () => {
    afterEach(() => vi.restoreAllMocks());

    const runShowIntro = (Cls, audio) => {
        const video = { volume: 'unset', muted: 'unset', currentTime: 9, play: () => new Promise(() => {}), pause() {} };
        const screen = { classList: { remove() {}, add() {} } };
        const byId = { 'screen-intro-video': screen, 'intro-video': video, 'btn-skip-video': null };
        vi.spyOn(document, 'getElementById').mockImplementation((id) => byId[id] ?? null);
        new Cls({ audioManager: audio }).showIntro();
        vi.restoreAllMocks();
        return video;
    };

    it('matches the frozen JS over seeded sound volumes', () => {
        const r = prng(867);
        const ODD = [0, -0, 1, -1, 2, NaN, Infinity, -Infinity, '0.5', '', 'loud', null, undefined, true, [0.3], {}];
        const hits = { low: 0, high: 0, mid: 0, skipped: 0 };
        for (let i = 0; i < 3000; i++) {
            const vol = r() < 0.7 ? r() * 4 - 1.5 : oneOf(r, ODD);
            const audio = { soundEnabled: oneOf(r, [true, false, undefined, 0]), soundVolume: vol };
            const ref = runShowIntro(RefIntroSystem, audio);
            const live = runShowIntro(IntroSystem, audio);
            expect(Object.is(live.volume, ref.volume), `vol=${String(vol)}: ${live.volume} vs ${ref.volume}`).toBe(true);
            expect(live.muted).toBe(ref.muted);
            expect(live.currentTime).toBe(ref.currentTime);
            if (ref.volume === 'unset') hits.skipped++;
            else if (ref.volume === 0) hits.low++;
            else if (ref.volume === 1) hits.high++;
            else hits.mid++;
        }
        expect(hits.low).toBeGreaterThan(200);
        expect(hits.high).toBeGreaterThan(200);
        expect(hits.mid).toBeGreaterThan(200);
        expect(hits.skipped).toBeGreaterThan(20);
    });
});
