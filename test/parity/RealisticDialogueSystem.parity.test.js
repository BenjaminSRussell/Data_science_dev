/**
 * Parity: RealisticDialogueSystem. The rules (thresholds, pattern choice, determineEmotion,
 * breakup line, random-draw cutoffs) now come from Rust/WASM (realistic_dialogue.rs). The frozen
 * JS (reference/RealisticDialogueSystem.js) and the live module must give the same line, use the
 * same number of Math.random draws, and throw in the same cases, over seeded inputs including
 * NaN, null, missing fields, strings, booleans, BigInt and Symbol relationships.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as live from '../../src/js/game/RealisticDialogueSystem.js';
import * as ref from './reference/RealisticDialogueSystem.js';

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

// Draws include the exact cutoffs (0.5, 0.7, 0.8) so the strict comparisons are tested.
const EDGE_DRAWS = [0, 0.5, 0.7, 0.8, 0.7000000000000001, 0.9999999999999999];

// One Math.random spy per test (installed in beforeEach); run() only reseeds its stream.
// A fresh vi.spyOn per call made this file take about 40 minutes.
let stream = () => 0;
let draws = 0;

/** Runs fn with Math.random fed from a fresh seeded stream; returns its outcome and draw count. */
function run(seed, fn) {
    const r = prng(seed);
    stream = () => {
        draws++;
        const x = r();
        return x < 0.1 ? EDGE_DRAWS[Math.floor(x * 60)] : x;
    };
    draws = 0;
    let out;
    try {
        out = { value: fn() };
    } catch (e) {
        out = { error: e?.constructor?.name };
    }
    return { ...out, draws };
}

const SITUATIONS = ['goodbye', 'crisis', 'conflict', 'casual', 'formal', undefined, null, 5, 'Crisis'];
const EMOTIONS = ['happy', 'angry', 'worried', 'neutral', 'sad', 'nervous', 'confused', 'uncertain',
    undefined, null, 'Happy', 0];
const PERSONALITIES = ['friendly', 'professional', 'casual', 'shy', 'blunt', undefined, null, 'hostile'];
const REASONS = ['ethics', 'neglect', 'money', 'betrayal', 'other', undefined, null];
const ACTIONS = ['betrayal', 'help', 'compliment', 'toString', '__proto__', undefined, 'gift'];
const ODD_RELS = [30, 50, 60, 80, 29.999, 60.0001, 80.5, NaN, undefined, null, '70', '', 'abc', true,
    false, 90n, 10n, -Infinity, Infinity, [], [70], { valueOf: () => 65 }];

function pickRel(r) {
    const x = r();
    if (x < 0.3) return ODD_RELS[Math.floor(r() * ODD_RELS.length)];
    if (x < 0.32) return Symbol('rel');
    return Math.round((r() * 140 - 20) * 10) / 10;
}
const pickOf = (r, list) => list[Math.floor(r() * list.length)];

describe('RealisticDialogueSystem parity', () => {
    beforeEach(() => {
        vi.spyOn(Math, 'random').mockImplementation(() => stream());
    });
    afterEach(() => vi.restoreAllMocks());

    it('generateDialogue matches the frozen JS over seeded contexts', () => {
        const r = prng(1596);
        const L = new live.RealisticDialogueSystem();
        const R = new ref.RealisticDialogueSystem();
        const seen = new Set();
        let threw = 0;
        let symbolOk = 0;
        for (let i = 0; i < 6000; i++) {
            const ctx = {};
            if (r() < 0.9) ctx.situation = pickOf(r, SITUATIONS);
            if (r() < 0.9) ctx.emotion = pickOf(r, EMOTIONS);
            if (r() < 0.9) ctx.personality = pickOf(r, PERSONALITIES);
            if (r() < 0.9) ctx.relationship = pickRel(r);
            const seed = i * 7919 + 1;
            const a = run(seed, () => L.generateDialogue(ctx));
            const b = run(seed, () => R.generateDialogue(ctx));
            expect(a).toEqual(b);
            if (b.error) threw++;
            else {
                seen.add(b.value);
                if (typeof ctx.relationship === 'symbol') symbolOk++;
            }
        }
        // Every pattern list and both filler forms and trailing off were reached.
        expect(seen.size).toBeGreaterThan(100);
        for (const [cat, lists] of Object.entries(R.dialoguePatterns)) {
            for (const [level, lines] of Object.entries(lists)) {
                expect(lines.some((l) => seen.has(l)), `${cat}.${level}`).toBe(true);
            }
        }
        expect([...seen].some((s) => /^(um|like|you know|I mean), /.test(s))).toBe(true);
        expect([...seen].some((s) => / (um|like|you know|I mean)\.\.\.$/.test(s))).toBe(true);
        expect(threw).toBeGreaterThan(0);
        expect(symbolOk).toBeGreaterThan(0);
    });

    it('generateRelationshipDialogue and determineEmotion match', () => {
        const r = prng(1598);
        const L = new live.RealisticDialogueSystem();
        const R = new ref.RealisticDialogueSystem();
        const emotions = new Set();
        for (let i = 0; i < 4000; i++) {
            const rel = pickRel(r);
            const situation = pickOf(r, SITUATIONS);
            const npc = { name: 'N', personality: pickOf(r, PERSONALITIES) };
            const a = run(i, () => L.determineEmotion(rel, situation));
            const b = run(i, () => R.determineEmotion(rel, situation));
            expect(a).toEqual(b);
            if (!b.error) emotions.add(b.value);
            expect(run(i, () => L.generateRelationshipDialogue(npc, rel, situation)))
                .toEqual(run(i, () => R.generateRelationshipDialogue(npc, rel, situation)));
        }
        expect([...emotions].sort()).toEqual(['angry', 'happy', 'neutral', 'worried']);
    });

    it('generateBreakupDialogue and generateEmotionalResponse match', () => {
        const r = prng(1552);
        const L = new live.RealisticDialogueSystem();
        const R = new ref.RealisticDialogueSystem();
        const lines = new Set();
        for (let i = 0; i < 4000; i++) {
            const rel = pickRel(r);
            const reason = pickOf(r, REASONS);
            const b = run(i, () => R.generateBreakupDialogue(rel, reason));
            expect(run(i, () => L.generateBreakupDialogue(rel, reason))).toEqual(b);
            if (!b.error) lines.add(b.value);
            const action = pickOf(r, ACTIONS);
            const npc = r() < 0.1 ? undefined : { personality: pickOf(r, PERSONALITIES) };
            expect(run(i, () => L.generateEmotionalResponse(action, npc, rel)))
                .toEqual(run(i, () => R.generateEmotionalResponse(action, npc, rel)));
        }
        expect(lines.size).toBe(7);
    });

    it('addNaturalSpeech, getRandomPattern and conversationSituation match', () => {
        const r = prng(1595);
        const L = new live.RealisticDialogueSystem();
        const R = new ref.RealisticDialogueSystem();
        const situations = new Set();
        let trailed = 0;
        let filled = 0;
        for (let i = 0; i < 4000; i++) {
            const p = pickOf(r, PERSONALITIES);
            const e = pickOf(r, EMOTIONS);
            const speech = run(i, () => R.addNaturalSpeech('Line.', p, e));
            expect(run(i, () => L.addNaturalSpeech('Line.', p, e))).toEqual(speech);
            if (speech.value === 'Line....') trailed++;
            else if (speech.value !== 'Line.') filled++;
            const cat = pickOf(r, ['greeting', 'concern', 'anger', 'nope', undefined]);
            const lvl = pickOf(r, ['casual', 'low', 'mild', 'strong', 'high', 'x']);
            expect(run(i, () => L.getRandomPattern(cat, lvl))).toEqual(run(i, () => R.getRandomPattern(cat, lvl)));
            const npc = r() < 0.1 ? null : { personality: pickOf(r, ['hostile', 'aggressive', 'friendly', undefined]) };
            const state = r() < 0.1 ? undefined : {
                anger: r() < 0.2 ? pickOf(r, ODD_RELS) : Math.round(r() * 80),
                fear: r() < 0.2 ? pickOf(r, ODD_RELS) : Math.round(r() * 80),
            };
            const rel = r() < 0.2 ? pickOf(r, ODD_RELS) : Math.round(r() * 100);
            const b = run(i, () => ref.conversationSituation(npc, rel, state));
            expect(run(i, () => live.conversationSituation(npc, rel, state))).toEqual(b);
            situations.add(b.value);
        }
        expect([...situations].sort()).toEqual(['casual', 'conflict', 'crisis']);
        // Non-vacuity: the trail-off and filler branches of addNaturalSpeech both fire often
        // (expected roughly 290 and 150 of 4000).
        expect(trailed).toBeGreaterThan(50);
        expect(filled).toBeGreaterThan(50);
    });

    it('patterns with odd lengths index the same way', () => {
        const L = new live.RealisticDialogueSystem();
        const R = new ref.RealisticDialogueSystem();
        for (const patterns of [{ length: 3, 0: 'a', 1: 'b', 2: 'c' }, { length: '2', 0: 'x', 1: 'y' }, { 0: 'z' }, 'abc']) {
            L.dialoguePatterns.t = { v: patterns };
            R.dialoguePatterns.t = { v: patterns };
            for (let i = 0; i < 50; i++) {
                expect(run(i, () => L.getRandomPattern('t', 'v'))).toEqual(run(i, () => R.getRandomPattern('t', 'v')));
            }
        }
    });
});
