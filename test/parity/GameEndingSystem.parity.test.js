/**
 * Parity: GameEndingSystem (port item 18). The marks, each ending's condition and the
 * ending hours now come from Rust/WASM (game_ending.rs). The frozen pre-port class and the
 * live one must track the same marks, find the same endings in the same order and report
 * the same stats over seeded runs of game states.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameEndingSystem } from '../../src/js/game/GameEndingSystem.js';
import { ReferenceGameEndingSystem } from './reference/GameEndingSystem.js';
import { RANKS } from '../../src/js/data/ranks.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const TOP = RANKS.length - 1;
const ODD = [NaN, undefined, null, '7', 'x', Infinity, -Infinity, -0];

function makeState(r) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const odd = (v) => (r() < 0.08 ? pick(ODD) : v);
    const licensed = r() < 0.4;
    const breakthroughs = Math.floor(r() * 5);
    const courses = Math.floor(r() * 4);
    return {
        money: odd(Math.floor(r() * 2_400_000) - 200_000),
        rankIndex: odd(r() < 0.5 ? TOP : Math.floor(r() * (TOP + 2))),
        perfectScores: odd(Math.floor(r() * 140)),
        tasksCompleted: odd(Math.floor(r() * 300)),
        startTime: r() < 0.3 ? undefined : 1_000_000,
        staff: r() < 0.1 ? 'x' : Array.from({ length: Math.floor(r() * 8) }, () => ({})),
        characterStats: { ethics: odd(Math.floor(r() * 220) - 110), getStat: () => 3 },
        timeManager: r() < 0.05 ? undefined : { totalDays: odd(Math.floor(r() * 160)) },
        mapProgressionSystem: r() < 0.3 ? undefined : { unlockedMaps: r() < 0.5 ? ['end_game'] : ['downtown'] },
        legalSystem: { hasLicense: () => licensed },
        researchPaperSystem: r() < 0.3 ? undefined : { getBreakthroughPapers: () => Array.from({ length: breakthroughs }) },
        educationSystem: r() < 0.3 ? undefined : {
            completedCourses: Array.from({ length: courses }),
            courses: { a: 1, b: 2, c: 3 },
            degrees: r() < 0.5 ? { bs: { acquired: true } } : { bs: { acquired: r() < 0.5 } },
        },
    };
}

describe('GameEndingSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('tracks the same marks and finds the same endings over seeded runs', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_000_000 + 7.3 * 3_600_000);
        for (let i = 0; i < 400; i++) {
            const r = prng(18000 + i);
            const live = new GameEndingSystem(makeState(r));
            const ref = new ReferenceGameEndingSystem(live.gameState);
            for (let step = 0; step < 12; step++) {
                const fresh = makeState(r);
                Object.assign(live.gameState, fresh);
                const a = live.checkVictoryConditions();
                const b = ref.checkVictoryConditions();
                expect(a, `run ${i} step ${step}`).toStrictEqual(b);
                expect(live.marks).toStrictEqual(ref.marks);
                for (const check of GameEndingSystem.CHECK_ORDER) {
                    expect(live[check](), `${check} run ${i} step ${step}`).toStrictEqual(ref[check]());
                }
                expect(live.getEndingStats()).toStrictEqual(ref.getEndingStats());
                if (a && r() < 0.5) {
                    live.earnedEndings.push({ type: a.type, title: a.title, day: 0 });
                    ref.earnedEndings.push({ type: b.type, title: b.title, day: 0 });
                }
            }
        }
    });

    it('agrees on the staff target and on marks restored from saves', () => {
        expect(GameEndingSystem.COMPANY_STAFF_TARGET).toBe(ReferenceGameEndingSystem.COMPANY_STAFF_TARGET);
        for (const marks of [{}, { peakMoney: '5', topRankMaxEthics: 90, topRankMinEthics: -60 }, { topRankMaxEthics: 'x' }, { peakMoney: Infinity }]) {
            const gs = { money: 10, rankIndex: TOP, characterStats: { ethics: 20 } };
            const live = new GameEndingSystem({ ...gs });
            const ref = new ReferenceGameEndingSystem({ ...gs });
            live.fromJSON({ marks });
            ref.fromJSON({ marks });
            expect(live.checkVictoryConditions()).toStrictEqual(ref.checkVictoryConditions());
            expect(live.marks).toStrictEqual(ref.marks);
        }
    });
});
