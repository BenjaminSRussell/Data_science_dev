/**
 * Parity for the repeat-payout gate (FINISH item 30): the live NPCManager.limitRepeatPayout
 * (Rust/WASM rewarding and strip decisions) must return the same effects object and leave the
 * same flags and payout ledger as the frozen pre-port copy, over a seeded spread of effects,
 * flags, ledger days and conversation nodes.
 */
import { describe, it, expect } from 'vitest';
import { NPCManager } from '../../src/js/game/NPCManager.js';
import { referenceLimitRepeatPayout } from './reference/NPCPayoutGate.js';

function rng(seed) {
    let x = seed >>> 0;
    return () => {
        x = (x * 1664525 + 1013904223) >>> 0;
        return x / 4294967296;
    };
}

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const NUM = [undefined, -20, -1, 0, 0.5, 1, 5, 50];
const XP = [undefined, '', 'data_science', 'career'];
const FLAGS = [undefined, 'loan_taken', 'seed_interest'];
const DAYS = [undefined, 0, 1, 2, 3, 4];
const NODES = [undefined, 'root', 'deep'];

function makeEffects(r) {
    const e = {};
    const n = (k, v) => { if (v !== undefined) e[k] = v; };
    n('money', pick(r, NUM));
    n('reputation', pick(r, NUM));
    n('relationship', pick(r, NUM));
    n('xp', pick(r, XP));
    n('xpAmount', pick(r, [undefined, 10]));
    n('flag', pick(r, FLAGS));
    n('energy', pick(r, [undefined, -5]));
    return e;
}

describe('NPC repeat-payout gate parity (Rust/WASM vs frozen reference)', () => {
    it('matches the frozen gate over seeded effects, ledgers and flags', () => {
        const r = rng(20261211);
        let checked = 0;
        for (let i = 0; i < 1500; i++) {
            const today = pick(r, [0, 1, 2, 3, 4]);
            const timeManager = { totalDays: today };
            const gs = { timeManager, money: 0, reputation: 0 };
            const mgr = new NPCManager(gs);
            const npcId = 'npc1';
            const node = pick(r, NODES);
            const flagSet = {};
            if (r() < 0.5) flagSet.loan_taken = true;
            if (r() < 0.5) flagSet.seed_interest = true;
            const payouts = {};
            const choiceText = pick(r, ['Ask about gigs', 'Take the loan']);
            const key = `${node || 'root'}:${choiceText}`;
            const recorded = pick(r, DAYS);
            if (recorded !== undefined) payouts[key] = recorded;

            mgr.currentConversation = node ? { currentNode: node } : null;
            mgr.npcStates[npcId] = { currentNode: 'root', flags: { ...flagSet }, history: [], payouts: { ...payouts } };
            const refState = { currentNode: 'root', flags: { ...flagSet }, payouts: { ...payouts } };

            const effA = makeEffects(r);
            const effB = JSON.parse(JSON.stringify(effA));
            const choice = { text: choiceText };

            const outLive = mgr.limitRepeatPayout(npcId, choice, effA);
            const outRef = referenceLimitRepeatPayout(refState, node, choice, effB, today);

            const ctx = JSON.stringify({ effA, flagSet, payouts, node, today });
            expect(outLive, ctx).toEqual(outRef);
            expect(mgr.npcStates[npcId].flags, ctx).toEqual(refState.flags);
            expect(mgr.npcStates[npcId].payouts, ctx).toEqual(refState.payouts);
            checked++;
        }
        expect(checked).toBe(1500);
    });
});
