/**
 * Parity: ProjectHelpers (port item 21). Work power, training the AI, the office upgrade button,
 * the AI XP bar and stat bars, and the coding session's clock and time steps now come from
 * Rust/WASM (project_helpers.rs). The frozen pre-port helpers and the live ones must leave the
 * same state, calls and DOM for the same seeded games, with Math.random pinned.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as live from '../../src/js/helpers/ProjectHelpers.js';
import * as ref from './reference/ProjectHelpers.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const ODD = [NaN, undefined, null, '12', 'x', Infinity, -0, 0, -5];

const DOM = `<div id="working-overlay" class="hidden"><button id="btn-stop-work"></button></div>
<div id="work-progress-fill"></div><div id="work-progress-text"></div><div id="work-time-passed"></div>
<div class="office-badge"><span class="office-icon"></span></div><div id="current-office-name"></div>
<button id="btn-upgrade-office"></button><div id="next-office-info"></div><div id="next-office-icon"></div><div id="next-office-name"></div>
<div class="ai-console-section hidden"></div><div id="ai-name"></div><div id="ai-level"></div><div id="ai-stat-int"></div>
<div id="ai-stat-spd"></div><div id="ai-stat-crea"></div><div id="ai-xp-fill"></div><button id="btn-train-ai"></button>
<div id="stats-name"></div><div id="total-level"></div><div id="stats-endings-list"></div><div id="stats-achievements-list"></div>
<div class="stat-card" data-stat="intelligence"><span class="stat-value"></span><div class="stat-bar-fill"></div><span class="stat-xp"></span></div>
<div class="stat-card" data-stat="charisma"><span class="stat-value"></span><div class="stat-bar-fill"></div><span class="stat-xp"></span></div>`;

function makeGame(r) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const odd = (v) => (r() < 0.12 ? pick(ODD) : v);
    const log = [];
    const hasStats = r() < 0.85;
    const intel = odd(Math.floor(r() * 20));
    const speed = odd(Math.floor(r() * 60) - 10);
    const energy = r() < 0.8;
    const stats = [
        { id: 'intelligence', value: odd(Math.floor(r() * 12)), maxLevel: odd(pick([10, 0, 5])), xp: r() * 100, xpNeeded: 100 },
        { id: 'charisma', value: odd(Math.floor(r() * 12)), maxLevel: odd(10), xp: r() * 50, xpNeeded: 80 },
    ];
    return {
        log,
        characterStats: hasStats ? {
            getStat: () => intel,
            getTotalBonuses: () => (r() < 0.1 ? undefined : { taskSpeed: speed }),
            getAllStats: () => stats,
        } : undefined,
        gameState: {
            money: odd(Math.floor(r() * 400000) - 100),
            officeIndex: odd(Math.floor(r() * 6)),
            playerName: pick(['', 'Ada', undefined]),
            completedAchievements: [],
        },
        timeManager: { hasEnergy: () => energy, useEnergy: (e) => log.push(['energy', e]) },
        projectSystem: { workOnProject: (p) => log.push(['work', p]), lastResult: null, checkProgress: () => null },
        aiSystem: r() < 0.2 ? undefined : {
            name: 'Bot', level: 3, intelligence: 4, speed: 2, creativity: odd(3),
            xp: odd(Math.floor(r() * 300)), xpToNextLevel: odd(pick([200, 0, 100])),
            dataPoints: odd(Math.floor(r() * 30) - 5),
            train: (n) => { log.push(['train', n]); return { xpGained: n * 3, leveledUp: n > 8 }; },
            getEffectiveCreativity: () => 7,
        },
        showToast: (m, k) => log.push(['toast', m, k]),
        showError: (m) => log.push(['error', m]),
        handleTimeAdvance: (h) => log.push(['time', h]),
        handleUpgradeOffice: () => log.push('upgrade'),
        updateOfficeScreen: () => log.push('office'),
        audioManager: { play: (s) => { log.push(['audio', s]); return false; } },
        uiUpdater: { updateAllUI: () => log.push('ui'), updateCareerScreen: () => log.push('career') },
    };
}

function snapshot(game) {
    const q = (s) => document.querySelector(s);
    return {
        log: game.log, money: game.gameState.money, points: game.aiSystem?.dataPoints,
        html: document.body.innerHTML,
        upgradeDisabled: q('#btn-upgrade-office').disabled,
        xpWidth: q('#ai-xp-fill').style.width,
        statWidths: [...document.querySelectorAll('.stat-bar-fill')].map(e => e.style.width),
    };
}

describe('ProjectHelpers parity', () => {
    beforeEach(() => { document.body.innerHTML = DOM; });
    afterEach(() => vi.restoreAllMocks());

    for (const fn of ['simulateWorkTick', 'handleTrainAI', 'updateOfficeScreen', 'updateStatsScreen', 'handleWorkOnProject']) {
        it(`${fn} leaves the same state over seeded games`, () => {
            for (let i = 0; i < 400; i++) {
                const results = [live, ref].map((mod) => {
                    document.body.innerHTML = DOM;
                    const game = makeGame(prng(21000 + i));
                    vi.spyOn(Math, 'random').mockImplementation(prng(i));
                    mod[fn](game);
                    vi.restoreAllMocks();
                    return snapshot(game);
                });
                expect(results[0], `${fn} game ${i}`).toStrictEqual(results[1]);
            }
        });
    }

    it('runs a whole coding session the same way, click by click', () => {
        for (let i = 0; i < 40; i++) {
            const results = [live, ref].map((mod) => {
                document.body.innerHTML = DOM;
                const game = makeGame(prng(21500 + i));
                vi.spyOn(Math, 'random').mockImplementation(prng(i));
                mod.startWorkingSession(game, 1 + (i % 4));
                const seen = [];
                const btn = document.getElementById('btn-advance-work');
                for (let k = 0; k < 45 && btn; k++) {
                    btn.onclick();
                    seen.push([document.getElementById('work-time-passed').textContent,
                        document.getElementById('work-progress-text').textContent]);
                }
                vi.restoreAllMocks();
                return { ...snapshot(game), seen, session: { ...game.workSession } };
            });
            expect(results[0], `session ${i}`).toStrictEqual(results[1]);
        }
    });
});
