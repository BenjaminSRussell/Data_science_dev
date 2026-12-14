/**
 * Parity: taskBrief.js. The row markup and HTML escaping now come from Rust/WASM
 * (taskBriefRowsHtml, crates/ds-core/src/task_brief.rs). The frozen JS module and the live one
 * must agree exactly on seeded tasks: rows, markup and what renderTaskBrief writes, including
 * missing and falsy fields, template fallback, non-string values, nested arrays, markup
 * characters, surrogate pairs and lone surrogates (which stay on the JS path).
 */
import { describe, it, expect } from 'vitest';
import { taskBriefRows, taskBriefHTML, renderTaskBrief } from '../../src/js/game/taskBrief.js';
import * as ref from './reference/taskBrief.js';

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

const PIECES = ['a', 'Z', ' ', '&', '<', '>', '"', "'", '/', '&amp;', 'é', '\u{1F600}', '\uD83D', '\uDE00',
    'SQL', 'finance', '\n', '\t', '\u0000', '中', ';'];
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

function makeString(r, lone) {
    const n = Math.floor(r() * 8);
    let s = '';
    for (let i = 0; i < n; i++) {
        let p = PIECES[Math.floor(r() * PIECES.length)];
        if (!lone && (p === '\uD83D' || p === '\uDE00')) p = '&';
        s += p;
    }
    return s;
}

function makeValue(r, lone, depth = 0) {
    const k = r();
    if (k < 0.12) return undefined;
    if (k < 0.18) return null;
    if (k < 0.24) return '';
    if (k < 0.28) return 0;
    if (k < 0.30) return NaN;
    if (k < 0.36) return Math.floor(r() * 2000 - 1000) / (r() < 0.5 ? 1 : 8);
    if (k < 0.39) return r() < 0.5;
    if (k < 0.41) return { toString: () => '<obj>' };
    if (k < 0.43) return {};
    if (k < 0.55 && depth < 2) {
        const n = Math.floor(r() * 5);
        return Array.from({ length: n }, () => makeValue(r, lone, depth + 1));
    }
    return makeString(r, lone);
}

function makeFields(r, lone) {
    const o = {};
    for (const key of ['domain', 'subdomain', 'tools', 'skills', 'deliverable', 'realWorldContext']) {
        if (r() < 0.6) o[key] = makeValue(r, lone);
    }
    return o;
}

// A non-empty string, so the field always yields a row (all PIECES are non-empty).
function makeFilled(r, lone) {
    return makeString(r, lone) || PIECES[Math.floor(r() * 6)];
}

// Every field truthy (tools and skills hold at least one truthy item), so all five rows show.
// Random fields alone reach five rows only ~0.1% of the time.
function makeFullTask(r, lone) {
    const task = {
        domain: makeFilled(r, lone),
        tools: [makeFilled(r, lone), makeValue(r, lone, 1)],
        skills: [makeValue(r, lone, 1), makeFilled(r, lone)],
        deliverable: r() < 0.8 ? makeFilled(r, lone) : 1 + Math.floor(r() * 99),
        realWorldContext: makeFilled(r, lone),
    };
    if (r() < 0.5) task.template = makeFields(r, lone);
    return task;
}

function makeTask(r) {
    const k = r();
    if (k < 0.02) return undefined;
    if (k < 0.03) return null;
    if (k < 0.04) return 0;
    const lone = r() < 0.1;
    if (k < 0.19) return makeFullTask(r, lone);
    const task = makeFields(r, lone);
    const t = r();
    if (t < 0.6) task.template = makeFields(r, lone);
    else if (t < 0.65) task.template = null;
    else if (t < 0.68) task.template = 'str';
    return task;
}

function fakeRoot(n) {
    const els = Array.from({ length: n }, () => ({ innerHTML: 'old', hidden: 'unset' }));
    return { els, querySelectorAll: (sel) => (sel === '.task-brief' ? els : []) };
}

describe('taskBrief parity', () => {
    it('rows, markup and render match the frozen JS over seeded tasks', () => {
        const r = prng(2430);
        const hits = { rustPath: 0, lonePath: 0, escaped: 0, empty: 0, fiveRows: 0, nonString: 0 };
        for (let i = 0; i < 5000; i++) {
            const task = makeTask(r);
            const rows = taskBriefRows(task);
            expect(rows).toEqual(ref.taskBriefRows(task));
            const html = taskBriefHTML(task);
            expect(html).toBe(ref.taskBriefHTML(task));

            const a = fakeRoot(2), b = fakeRoot(2);
            renderTaskBrief(task, a);
            ref.renderTaskBrief(task, b);
            expect(a.els).toEqual(b.els);

            const values = rows.map(row => String(row.value));
            if (values.some(v => LONE.test(v))) hits.lonePath++;
            else if (rows.length) hits.rustPath++;
            if (/&(amp|lt|gt|quot|#39);/.test(html)) hits.escaped++;
            if (!html) hits.empty++;
            if (rows.length === 5) hits.fiveRows++;
            if (rows.some(row => typeof row.value !== 'string')) hits.nonString++;
        }
        // Non-vacuity: every interesting branch was exercised many times.
        expect(hits.rustPath).toBeGreaterThan(2000);
        expect(hits.lonePath).toBeGreaterThan(50);
        expect(hits.escaped).toBeGreaterThan(1000);
        expect(hits.empty).toBeGreaterThan(50);
        expect(hits.fiveRows).toBeGreaterThan(50);
        expect(hits.nonString).toBeGreaterThan(50);
    });

    it('fixed edge cases match', () => {
        const cases = [
            undefined, null, {}, { template: {} },
            { domain: 'a&b', template: { subdomain: '<s>' } },
            { domain: 0, template: { domain: 'fallback-not-used' } },
            { domain: null, template: { domain: 'used' } },
            { tools: 'not-an-array', template: { tools: ['x'] } },
            { tools: [null, '', 0, 'ok', ['n', 'm'], NaN, "'q'"] },
            { deliverable: 42, realWorldContext: { toString: () => '"ctx"' } },
            { deliverable: '\uD800 lone', realWorldContext: 'pair \u{1F600}' },
            { deliverable: '\uDC00', skills: ['&amp;'] },
            { realWorldContext: '&lt;already&gt;' },
        ];
        for (const task of cases) {
            expect(taskBriefHTML(task)).toBe(ref.taskBriefHTML(task));
            expect(taskBriefRows(task)).toEqual(ref.taskBriefRows(task));
        }
        // A missing root is a no-op in both.
        expect(() => renderTaskBrief({ domain: 'x' }, null)).not.toThrow();
    });
});
