/**
 * Parity: NarrativeClaritySystem (port item 17). Phase, chapter, wealth, ethics, situation,
 * relationship-tier, recommendation and social rules now come from Rust/WASM
 * (narrative_clarity.rs). The frozen pre-port class and the live one must give the same
 * context, situations, motivations, recommendations and states for the same game states.
 */
import { describe, it, expect } from 'vitest';
import { NarrativeClaritySystem } from '../../src/js/game/NarrativeClaritySystem.js';
import { ReferenceNarrativeClaritySystem } from './reference/NarrativeClaritySystem.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const EDGES = [-1, 0, 6, 7, 29, 30, 89, 90, 179, 180, 999, 1000, 1001, 9999, 10000, 99999, 100000, -31, -30, 30, 31, 4, 5, 69, 70, 71, NaN, undefined, null, '50', 'x', Infinity, -Infinity];
const NPC_IDS = ['alex_rivera', 'professor_higgins', 'emma_bloom', 'stranger', 'ghost'];
const TYPES = ['mentor', 'business', 'investor', 'shopkeeper', 'friend', 'rival', 'criminal', 'romance', 'authority', 'other', undefined];
const PHASES = ['early', 'mid', 'late', 'endgame', 'weird', undefined, null];

function state(r) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const num = () => (r() < 0.4 ? pick(EDGES) : Math.floor(r() * 400000) - 50000);
    const rels = Object.fromEntries(NPC_IDS.map(id => [id, r() < 0.3 ? pick(EDGES) : Math.floor(r() * 120) - 10]));
    // Fixed up front, so both sides see the same NPCs however often they ask.
    const npcs = Object.fromEntries(NPC_IDS.map(id => [id, id === 'ghost' ? null : { id, name: `N ${id}`, type: pick(TYPES), title: r() < 0.5 ? 'clerk' : undefined }]));
    const met = NPC_IDS.filter(() => r() < 0.7).map(id => ({ id }));
    return {
        timeManager: r() < 0.1 ? undefined : { totalDays: r() < 0.4 ? pick(EDGES) : Math.floor(r() * 300) },
        rankIndex: num(), money: num(), reputation: num(),
        characterStats: r() < 0.5 ? { ethics: r() < 0.3 ? pick(EDGES) : Math.floor(r() * 200) - 100 } : { getStat: ((v) => () => v)(pick(EDGES)) },
        storylineManager: r() < 0.5 ? undefined : { storylinePhase: pick(PHASES) },
        currentRank: r() < 0.5 ? undefined : { title: 'Analyst' },
        npcManager: r() < 0.1 ? undefined : {
            getNPC: (id) => npcs[id],
            getRelationship: (id) => rels[id],
            getMetNPCs: () => met,
        },
    };
}

function decision(r) {
    const n = Math.floor(r() * 4);
    const choices = {};
    for (let k = 0; k < n; k++) {
        const val = () => (r() < 0.2 ? [undefined, 'x', '5', NaN, 0][Math.floor(r() * 5)] : Math.floor(r() * 2000) - 1000);
        choices[`choice_${k}_x`] = { consequences: { ethics: val(), money: val(), reputation: val(), risk: r() < 0.3 ? 'jail' : undefined } };
    }
    return { choices };
}

describe('NarrativeClaritySystem parity', () => {
    it('agrees on context, situations, motivations, recommendations and states', () => {
        for (let i = 0; i < 1500; i++) {
            const gs = state(prng(17000 + i));
            const live = new NarrativeClaritySystem(gs);
            const ref = new ReferenceNarrativeClaritySystem(gs);
            const ctx = live.getNarrativeContext();
            expect(ctx, `state ${i}`).toStrictEqual(ref.getNarrativeContext());
            for (const id of NPC_IDS) expect(live.getCharacterMotivation(id)).toBe(ref.getCharacterMotivation(id));
            expect(live.getEconomyState()).toBe(ref.getEconomyState());
            const d = decision(prng(i));
            expect(live.getDecisionRecommendation(d)).toBe(ref.getDecisionRecommendation(d));
            expect(live.getDecisionRecommendation(d, ctx)).toBe(ref.getDecisionRecommendation(d, ctx));
        }
    });

    it('agrees on the social state, phases and situations at the edges', () => {
        for (let i = 0; i < 200; i++) {
            const gs = state(prng(9 + i));
            expect(new NarrativeClaritySystem(gs).getSocialState()).toBe(new ReferenceNarrativeClaritySystem(gs).getSocialState());
        }
        const live = new NarrativeClaritySystem({});
        const ref = new ReferenceNarrativeClaritySystem({});
        for (const d of EDGES) {
            expect(NarrativeClaritySystem.phaseForDays(d)).toBe(ReferenceNarrativeClaritySystem.phaseForDays(d));
            for (const p of PHASES) expect(NarrativeClaritySystem.chapterFor(p, d)).toBe(ReferenceNarrativeClaritySystem.chapterFor(p, d));
            expect(live.getPhaseSituation(d)).toStrictEqual(ref.getPhaseSituation(d));
            for (const m of [-5, 0, 100000, NaN]) {
                for (const e of [-40, 0, 40]) {
                    expect(live.getSituationDescription(d, m, d, e)).toStrictEqual(ref.getSituationDescription(d, m, d, e));
                }
            }
        }
    });
});
