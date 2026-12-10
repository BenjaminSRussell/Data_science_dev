/**
 * Parity: StockMarketHelpers (port item 19). Index change, percent and volume display, the
 * shady-dealings unlock, the arrest, serving time and the guard's bribe now come from
 * Rust/WASM (stock_helpers.rs). The frozen pre-port helpers and the live ones must leave
 * the same game state, toasts and jail text for the same inputs, with Math.random pinned.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as live from '../../src/js/helpers/StockMarketHelpers.js';
import * as ref from './reference/StockMarketHelpers.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const ODD = [NaN, undefined, null, '120', 'x', Infinity, -Infinity, -0, 0];

function makeGame(r) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const odd = (v) => (r() < 0.12 ? pick(ODD) : v);
    const log = [];
    const game = {
        log,
        gameState: {
            money: odd(Math.floor(r() * 20000) - 2000),
            reputation: odd(Math.floor(r() * 300) - 20),
            jailSentence: odd(Math.floor(r() * 40) - 3),
            legalSystem: r() < 0.3 ? undefined : { lawyer: pick([null, 'cheap', 'average', 'expensive', 'nope']) },
            crimeSystem: { serveJailDay: () => log.push('serveDay') },
        },
        characterStats: { ethics: odd(Math.floor(r() * 120) - 60), modifyEthics: (d) => log.push(['ethics', d]) },
        showToast: (m, k) => log.push(['toast', m, k]),
        showError: (m) => log.push(['error', m]),
        screenManager: { showScreen: (s) => log.push(['screen', s]) },
        uiUpdater: { updateAllUI: () => log.push('ui'), updateHeatMeter: () => log.push('heat') },
        audioManager: { play: (s) => log.push(['audio', s]) },
        handleTimeAdvance: (h) => log.push(['time', h]),
    };
    return game;
}

function snapshot(game) {
    const { log, gameState } = game;
    return {
        log, money: gameState.money, reputation: gameState.reputation, jailSentence: gameState.jailSentence,
        jailText: document.getElementById('jail-time-left').textContent,
        shadyHidden: document.getElementById('shady-dealings').classList.contains('hidden'),
    };
}

describe('StockMarketHelpers parity', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="jail-time-left"></div><div id="shady-dealings"></div>';
    });
    afterEach(() => vi.restoreAllMocks());

    it('formats percents and volumes the same', () => {
        for (const v of [...ODD, 0.004, -0.004, 1.235, -12.5, 999, 1000, 999999, 1000000, 2.5e9, '5000', -3]) {
            expect(live.formatPercentChange(v)).toStrictEqual(ref.formatPercentChange(v));
            expect(live.formatVolume(v)).toBe(ref.formatVolume(v));
        }
    });

    for (const fn of ['handleArrest', 'handleServeJailTime', 'handleBribeGuard', 'updateShadyDealings']) {
        it(`${fn} leaves the same state over seeded games`, () => {
            for (let i = 0; i < 600; i++) {
                const results = [live, ref].map((mod) => {
                    document.getElementById('jail-time-left').textContent = '';
                    document.getElementById('shady-dealings').className = '';
                    const game = makeGame(prng(19000 + i));
                    vi.spyOn(Math, 'random').mockImplementation(prng(i));
                    mod[fn](game, i % 3 ? 'caught red-handed ' : undefined);
                    vi.restoreAllMocks();
                    return snapshot(game);
                });
                expect(results[0], `${fn} game ${i}`).toStrictEqual(results[1]);
            }
        });
    }
});
