/**
 * Parity with the original C++ core (src/cpp, removed) through the Rust/WASM
 * build the browser loads: every line of cpp_core/commands.txt runs through
 * the exported GameState / DataGenerator / Scorer / Economy / TaskSystem
 * classes and must print exactly what the original C++ printed
 * (cpp_core/expected.txt, generated in CI by cpp_core/driver.cpp).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '../../src/js/wasm/core.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'cpp_core');
const lines = file => readFileSync(join(dir, file), 'utf8').split('\n').slice(0, -1);

const economy = new core.Economy();
const tasks = new core.TaskSystem();
const repeat = (n, f) => Array.from({ length: n }, f).join(' ');

function run(line) {
    const [cmd, ...a] = line.split(/\s+/).filter(Boolean);
    const i = k => Number.parseInt(a[k], 10);
    const b = k => a[k] !== '0';
    switch (cmd) {
        case 'reward': return String(economy.calculateReward(i(0), i(1), Number(a[2])));
        case 'rep': return String(economy.calculateReputation(i(0)));
        case 'salary': return String(economy.getSalaryMultiplier(i(0)));
        case 'required': return String(economy.getRequiredReputation(i(0)));
        case 'promote': return String(economy.canPromote(i(0), i(1)));
        case 'difficulty': return String(tasks.getDifficultyForRank(i(0)));
        case 'base': return String(tasks.getBaseReward(i(0)));
        case 'potential': return String(tasks.calculatePotentialReward(i(0), i(1)));
        case 'timelimit': return String(tasks.getTimeLimitForDifficulty(i(0)));
        case 'combine': return String(core.Scorer.combineScores(i(0), i(1), i(2)));
        case 'stars': return String(new core.Scorer(1).getStarsFromScore(i(0)));
        case 'chartscore': {
            const s = new core.Scorer(Number(a[0]));
            return repeat(i(1), () => s.calculateChartScore(a[2], a[3], b(4), b(5), b(6)));
        }
        case 'clarity': {
            const s = new core.Scorer(Number(a[0]));
            return repeat(i(1), () => s.scoreVisualClarity(b(2), b(3), b(4)));
        }
        case 'accuracy': {
            const s = new core.Scorer(Number(a[0]));
            return repeat(i(1), () => s.scoreDataAccuracy());
        }
        case 'approp': {
            const s = new core.Scorer(Number(a[0]));
            return repeat(i(1), () => s.scoreChartAppropriateness(a[2], a[3]));
        }
        case 'gs': {
            const gs = new core.GameState();
            for (const op of a[0].split(',')) {
                const [name, v] = op.split(':');
                const n = Number.parseInt(v, 10);
                if (name === 'incTasks') gs.incrementTasksCompleted();
                else if (name === 'incPerfect') gs.incrementPerfectScores();
                else if (name === 'reset') gs.reset();
                else gs[name](n);
            }
            return gs.toJSON();
        }
        case 'fromjson': {
            const gs = new core.GameState();
            gs.setMoney(777);
            gs.fromJSON(line.slice(9));
            return gs.toJSON();
        }
        case 'gen': {
            const g = new core.DataGenerator(Number(a[0]));
            return a[1].split(',').map(item => {
                const p = item.split(':');
                switch (p[0]) {
                    case 'q': return g.generateQuarterlySales();
                    case 'm': return g.generateMonthlyRevenue();
                    case 'p': return g.generateProductComparison();
                    case 'c': return g.generateCategoryBreakdown();
                    case 't': return g.generateTrendAnalysis();
                    default: return g.generateRandomData(Number(p[1]), Number(p[2]), Number(p[3]));
                }
            }).join('|');
        }
        default: return 'unknown command';
    }
}

describe('C++ core parity (original C++ vs Rust/WASM)', () => {
    it('every command prints what the C++ printed', () => {
        const commands = lines('commands.txt');
        const expected = lines('expected.txt');
        expect(expected.length).toBe(commands.length);
        const mismatches = [];
        commands.forEach((c, k) => {
            const got = run(c);
            if (got !== expected[k]) mismatches.push(`${c}\n  wasm: ${got}\n  c++:  ${expected[k]}`);
        });
        expect(mismatches.slice(0, 10), `${mismatches.length} mismatches`).toEqual([]);
    });
});
