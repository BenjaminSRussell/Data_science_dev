/* global console */
// Writes commands.txt: deterministic inputs for the C++-core parity suite.
// Each line is one command; driver.cpp (the original C++) and the Rust/WASM
// runners print one output line per command. Run: node gen-commands.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const r = prng(20261204);
const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = xs => xs[Math.floor(r() * xs.length)];
const u32 = () => Math.floor(r() * 4294967296);
const INT_MIN = -2147483648, INT_MAX = 2147483647;
const extremeInt = () => pick([INT_MIN, INT_MAX, 0, -1, 1, -1000000000, -1000000001, int(-5000, 5000), int(INT_MIN, INT_MAX)]);

const DATA_TYPES = ['quarterly_sales', 'monthly_revenue', 'product_comparison', 'category_breakdown',
    'trend_analysis', 'customer_demographics', 'performance_metrics', 'nope', 'Quarterly_sales'];
const CHART_TYPES = ['bar', 'line', 'pie', 'scatter', 'doughnut', 'radar', 'area', 'BAR'];
const MULTS = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0, 0.37, 1.1, 2.75, 0.1, 7.3];
const flag = () => (r() < 0.5 ? 1 : 0);

const lines = [];
const add = (n, f) => { for (let i = 0; i < n; i++) lines.push(f()); };

add(600, () => `reward ${int(-1000, 1000000)} ${int(-3, 8)} ${r() < 0.7 ? pick(MULTS) : Math.round(r() * 2000) / 100}`);
add(40, () => `rep ${int(-5, 9)}`);
add(40, () => `salary ${int(-3, 9)}`);
add(40, () => `required ${int(-3, 9)}`);
add(300, () => `promote ${r() < 0.5 ? int(-100, 6000) : pick([0, 99, 100, 299, 300, 599, 600, 1199, 1200, 2499, 2500, 4999, 5000])} ${int(-2, 8)}`);
add(60, () => `difficulty ${pick([int(-10, 12), INT_MIN, INT_MAX])}`);
add(60, () => `base ${int(-1000, 1000)}`);
add(200, () => `potential ${int(-2, 8)} ${int(-5, 10)}`);
add(40, () => `timelimit ${int(-3, 7)}`);
add(600, () => `combine ${int(-200, 300)} ${int(-200, 300)} ${int(-200, 300)}`);
add(200, () => `stars ${int(-50, 150)}`);
add(300, () => `chartscore ${u32()} ${int(1, 20)} ${pick(DATA_TYPES)} ${pick(CHART_TYPES)} ${flag()} ${flag()} ${flag()}`);
add(100, () => `clarity ${u32()} ${int(1, 30)} ${flag()} ${flag()} ${flag()}`);
add(100, () => `accuracy ${u32()} ${int(1, 30)}`);
add(100, () => `approp ${u32()} ${int(1, 30)} ${pick(DATA_TYPES)} ${pick(CHART_TYPES)}`);

const GS_OPS = ['setMoney', 'addMoney', 'setReputation', 'addReputation', 'setRankIndex', 'addToTotalEarned'];
add(400, () => {
    const ops = [];
    for (let i = int(1, 12); i > 0; i--) {
        const k = r();
        if (k < 0.1) ops.push('incTasks');
        else if (k < 0.18) ops.push('incPerfect');
        else if (k < 0.2) ops.push('reset');
        else ops.push(`${pick(GS_OPS)}:${pick([extremeInt(), int(-10, 10)])}`);
    }
    return `gs ${ops.join(',')}`;
});

const FIELDS = ['money', 'reputation', 'rankIndex', 'tasksCompleted', 'perfectScores', 'totalEarned'];
const RAW = () => pick([String(extremeInt()), String(int(-10, 10)), 'null', '"12"', '1.5', '-', '12abc', '99999999999',
    '2147483648', '-2147483649', ' 42 ', '\t7', '-0', '007', 'true', '']);
const FIXED_JSON = ['', 'garbage', '{}', '"perfectScores":9', '{"money":', '{"money" 5}', '{"money":5', '{"money":5}{"money":6}',
    '{"moneyX":5,"money":6}', '{"reputation":42}', '{ "money" : 250 , "rankIndex": 2 }'];
for (const j of FIXED_JSON) lines.push(`fromjson ${j}`);
add(500, () => {
    const parts = [];
    for (const f of FIELDS) {
        if (r() < 0.6) parts.push(`${r() < 0.1 ? ' ' : ''}"${f}"${r() < 0.1 ? ' ' : ''}:${RAW()}`);
    }
    if (r() < 0.2) parts.reverse();
    return `fromjson {${parts.join(',')}}`;
});

const GEN = () => pick(['q', 'm', 'p', 'c', 't', `r:${int(-3, 25)}:${extremeInt()}:${extremeInt()}`, `r:${int(0, 12)}:${int(-20, 20)}:${int(-20, 20)}`]);
add(400, () => {
    const spec = [];
    for (let i = int(1, 6); i > 0; i--) spec.push(GEN());
    return `gen ${u32()} ${spec.join(',')}`;
});

const out = join(dirname(fileURLToPath(import.meta.url)), 'commands.txt');
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${lines.length} commands -> ${out}`);
