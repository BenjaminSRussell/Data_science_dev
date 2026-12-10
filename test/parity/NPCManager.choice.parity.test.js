/**
 * Parity: NPCManager choice graph rules (item 30, slice 4). The relationship gate for choices and
 * the XP default now come from Rust/WASM. Three checks: the live legacy getAvailableChoices keeps
 * the frozen unlock filter for every stage and level; the Rust gate agrees with the frozen rule over
 * every requirement edge (absent, zero, NaN, numeric string, fractional); and the live
 * applyChoiceEffects grants the frozen XP default for every amount edge.
 */
import { describe, it, expect } from 'vitest';
import { NPCManager, DIALOGUE_CHOICES } from '../../src/js/game/NPCManager.js';
import { npcChoiceUnlocked, npcChoiceXpAmount } from '../../src/js/wasm/core.js';
import { referenceUnlocked, referenceLockedTree, referenceXpAmount } from './reference/NPCChoiceRules.js';

const RELS = [0, 1, 19.9, 20, 39, 40, 60, 100];
const REQS = [undefined, null, 0, '', NaN, 20, '40', 60.5];

describe('NPCManager choice gate parity', () => {
    it('legacy getAvailableChoices keeps exactly the frozen unlock filter per stage and level', () => {
        const mgr = new NPCManager({});
        for (const stage of Object.keys(DIALOGUE_CHOICES)) {
            for (const rel of RELS) {
                const want = (DIALOGUE_CHOICES[stage] || DIALOGUE_CHOICES.greeting)
                    .filter(c => referenceUnlocked(rel, c.requiredRelationship))
                    .map(c => c.text);
                expect(mgr.getAvailableChoices(stage, rel).map(c => c.text), `${stage} @ ${rel}`).toEqual(want);
            }
        }
    });

    it('the Rust choice gate agrees with the frozen rule over every requirement edge', () => {
        for (const req of REQS) {
            for (const rel of RELS) {
                const frozen = referenceUnlocked(rel, req);
                const live = npcChoiceUnlocked(rel, Number(req));
                expect(live, `req ${String(req)} rel ${rel}`).toBe(frozen);
            }
        }
    });

    it('the frozen locked-tree rule and the Rust gate agree on every need', () => {
        for (const need of [undefined, 0, 20, 40.5, NaN]) {
            for (const rel of RELS) {
                const need0 = Number(need) || 0;
                expect(!npcChoiceUnlocked(rel, need0)).toBe(referenceLockedTree(rel, need0));
            }
        }
    });

    it('applyChoiceEffects grants the frozen XP default for every amount edge', () => {
        for (const amount of [undefined, null, 0, NaN, 35, 12]) {
            const grants = [];
            const stats = { addExperience: (id, n) => grants.push([id, n]) };
            const gs = { characterStats: stats, money: 0, reputation: 0 };
            const mgr = new NPCManager(gs);
            mgr.currentConversation = { npc: { id: 'npc-x' } };
            mgr.applyChoiceEffects({ xp: 'intelligence', xpAmount: amount });
            expect(grants[0][1], `amount ${String(amount)}`).toBe(referenceXpAmount(amount));
            expect(npcChoiceXpAmount(Number(amount))).toBe(referenceXpAmount(amount));
        }
    });
});
