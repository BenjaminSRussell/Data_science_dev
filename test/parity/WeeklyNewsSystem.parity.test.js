/**
 * Parity: WeeklyNewsSystem (port item 16). The week, headline and story picks, decision
 * rewrites, world-change cadence, office pick, market maths and storyline advances now
 * come from Rust/WASM (weekly_news.rs). The frozen pre-port class and the live one must
 * build the same papers from the same game states, with Math.random pinned for both.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { WeeklyNewsSystem } from '../../src/js/game/WeeklyNewsSystem.js';
import { ReferenceWeeklyNewsSystem } from './reference/WeeklyNewsSystem.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const CHOICES = ['accept', 'stay_quiet', 'expose', 'reject', 'negotiate', 'internal_report', 'other', 7, undefined];
const IDS = ['criminal_opportunity', 'whistleblower', 'first_job_offer', 'nope', '', 3, undefined];
const ODD_DAYS = [0, 6, 7, 27, 28, -1, -15, NaN, undefined, '35', 3.5, 400];

function gameState(r, i) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const totalDays = i < ODD_DAYS.length ? ODD_DAYS[i] : Math.floor(r() * 200);
    const decisions = Array.from({ length: Math.floor(r() * 4) }, () => ({
        decisionId: pick(IDS), choice: pick(CHOICES), week: r() < 0.2 ? undefined : Math.floor(r() * 30) - 2,
    }));
    const stocks = Array.from({ length: Math.floor(r() * 5) }, (_, k) => ({
        id: `s${k}`, ticker: r() < 0.5 ? `T${k}` : undefined, name: r() < 0.5 ? `Stock ${k}` : undefined,
        price: r() < 0.1 ? pick([0, -3, 'x', '12', NaN, Infinity]) : 1 + r() * 200,
        volatility: r() < 0.2 ? pick([undefined, 'x', -0.1, '0.3']) : r(),
        history: r() < 0.15 ? pick([undefined, [], 'x']) : Array.from({ length: Math.floor(r() * 12) }, () => r() < 0.1 ? pick([0, 'x', NaN]) : 1 + r() * 200),
    }));
    return {
        timeManager: totalDays === undefined && r() < 0.5 ? undefined : { totalDays, getDateString: () => `Day ${totalDays}` },
        characterStats: { ethics: pick([-100, -60, -30, 0, 20, 40, 70, 100, undefined]) },
        storylineManager: r() < 0.15 ? undefined : { majorDecisions: decisions },
        stockMarket: { stocks },
    };
}

describe('WeeklyNewsSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('builds the same papers across a seeded run of weeks and game states', () => {
        for (let i = 0; i < 600; i++) {
            const state = gameState(prng(1000 + i), i);
            const live = new WeeklyNewsSystem(state);
            const ref = new ReferenceWeeklyNewsSystem(state);
            for (let w = 0; w < 3; w++) {
                vi.spyOn(Math, 'random').mockImplementation(prng(i * 7 + w));
                const a = live.generateWeeklyNews();
                vi.restoreAllMocks();
                vi.spyOn(Math, 'random').mockImplementation(prng(i * 7 + w));
                const b = ref.generateWeeklyNews();
                vi.restoreAllMocks();
                expect(a, `state ${i} paper ${w}`).toStrictEqual(b);
                expect(live.getStorylineState()).toStrictEqual(ref.getStorylineState());
                if (state.timeManager && typeof state.timeManager.totalDays === 'number') state.timeManager.totalDays += 7;
            }
        }
    });

    it('agrees week by week on headlines, stories, world changes and offices', () => {
        const state = gameState(prng(5), 99);
        const live = new WeeklyNewsSystem(state);
        const ref = new ReferenceWeeklyNewsSystem(state);
        for (const week of [-8, -3, -1, 0, 1, 2, 3, 4, 4.5, 5, 6, 8, 9, 12, 12.5, 13, 16, 17, 40, 41, 104, NaN]) {
            live.weekNumber = week;
            ref.weekNumber = week;
            expect(live.generateHeadline(), `week ${week}`).toBe(ref.generateHeadline());
            for (const fn of ['generateCriminalStory', 'generateEthicalStory', 'generateNeutralStory']) {
                expect(live[fn](week, []), `${fn} ${week}`).toBe(ref[fn](week, []));
            }
            vi.spyOn(Math, 'random').mockImplementation(prng(3));
            const a = live.generateWorldChanges();
            vi.restoreAllMocks();
            vi.spyOn(Math, 'random').mockImplementation(prng(3));
            const b = ref.generateWorldChanges();
            vi.restoreAllMocks();
            expect(a, `world ${week}`).toStrictEqual(b);
            // A NaN week indexes no office and throws on both sides.
            if (!Number.isNaN(week)) expect(live.generateNewLocation(week)).toStrictEqual(ref.generateNewLocation(week));
            live.updateStorylineProgress();
            ref.updateStorylineProgress();
            expect(live.storylineProgress).toStrictEqual(ref.storylineProgress);
        }
    });
});
