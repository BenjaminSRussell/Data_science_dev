/**
 * Parity: StorylineManager (port item 24). The act, the decision week, story progress, gamble
 * outcomes, the demotion when fired, the money and ethics decision gates and the check cooldown
 * now come from Rust/WASM (storyline.rs). The frozen pre-port class and the live one must offer
 * and resolve the same decisions and leave the same state over seeded games.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { StorylineManager } from '../../src/js/game/StorylineManager.js';
import { ReferenceStorylineManager } from './reference/StorylineManager.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const ODD = [NaN, undefined, null, 'x', Infinity, -0];

function makeState(r, log) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const odd = (v) => (r() < 0.1 ? pick(ODD) : v);
    return {
        money: odd(Math.floor(r() * 60000) - 5000),
        reputation: odd(Math.floor(r() * 7000) - 200),
        rankIndex: odd(Math.floor(r() * 5)),
        timeManager: { totalDays: odd(Math.floor(r() * 250)) },
        characterStats: { ethics: odd(Math.floor(r() * 100) - 50), modifyEthics: (d) => log.push(['ethics', d]) },
        mainGame: { handleArrest: (w) => log.push(['arrest', w]) },
    };
}

describe('StorylineManager parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('offers and resolves the same decisions over seeded games', () => {
        let clock = 1_700_000_000_000;
        vi.spyOn(Date, 'now').mockImplementation(() => clock);
        for (let i = 0; i < 300; i++) {
            const r = prng(24000 + i);
            const logs = [[], []];
            const states = [makeState(prng(24000 + i), logs[0]), makeState(prng(24000 + i), logs[1])];
            const mgrs = [new StorylineManager(states[0]), new ReferenceStorylineManager(states[1])];
            mgrs.forEach((m) => { m.random = prng(i); });
            for (let step = 0; step < 12; step++) {
                clock += Math.floor(r() * 40000);
                const days = Math.floor(r() * 30);
                states.forEach((s) => { s.timeManager.totalDays = (Number(s.timeManager.totalDays) || 0) + days; });
                const res = mgrs.map((m, k) => {
                    m.initialize?.();
                    const offered = m.getAvailableDecisions().map((d) => d.id);
                    const all = m.getAvailableDecisions({ includeAll: true }).map((d) => d.id);
                    const next = m.checkForAvailableDecisions();
                    let out = null;
                    if (next) out = m.processDecision(next.id, step % next.choices.length);
                    return {
                        offered, all, phase: m.determinePhase(), out: JSON.parse(JSON.stringify(out)),
                        state: JSON.parse(JSON.stringify({ ...states[k], mainGame: 0, characterStats: 0 })),
                        progress: m.storylineProgress, decisions: m.majorDecisions, log: logs[k],
                    };
                });
                expect(res[0], `game ${i} step ${step}`).toStrictEqual(res[1]);
            }
        }
    });

    it('applies the check cooldown the same way', () => {
        let clock = 0;
        vi.spyOn(Date, 'now').mockImplementation(() => clock);
        const mgrs = [new StorylineManager(makeState(prng(1), [])), new ReferenceStorylineManager(makeState(prng(1), []))];
        mgrs.forEach((m) => { m.triggerDecisionIfAvailable = m.triggerDecisionIfAvailable.bind(m); });
        for (const step of [0, 29999, 1, 30000, 5, NaN, 30000, 100000]) {
            clock += step;
            const seen = mgrs.map((m) => {
                try { m.triggerDecisionIfAvailable(); } catch { /* UI missing in the stub */ }
                return m.lastDecisionCheck;
            });
            expect(seen[0]).toStrictEqual(seen[1]);
        }
    });
});
