/**
 * Parity: NPCManager relationship arithmetic (item 30, first slice). The clamp, truncated gain,
 * carry rounding, carry-at-bound rule, setRelationship clamp and gift gain taper now come from
 * Rust/WASM. Over a seeded sequence of changes against live NPCs, the live modifyRelationship
 * must leave the same level and carry as the frozen arithmetic, and setRelationship and the
 * gift taper must match the frozen formulas over edge values.
 */
import { describe, it, expect } from 'vitest';
import { NPCManager, getPersonalityTrait, giftGainFor } from '../../src/js/game/NPCManager.js';
import { referenceModifyStep, referenceSetValue, referenceGiftGain } from './reference/NPCRelationshipMath.js';

function freshManager() {
    return new NPCManager({});
}

describe('NPCManager relationship arithmetic parity', () => {
    it('modifyRelationship tracks the frozen level and carry over a seeded sequence', () => {
        const mgr = freshManager();
        const npcs = mgr.getAllNPCs().slice(0, 6);
        expect(npcs.length).toBeGreaterThan(0);
        let a = 1616;
        for (const npc of npcs) {
            const mult = getPersonalityTrait(npc.personality).relationshipGain;
            const frozen = { rel: 0, carry: 0 };
            mgr.relationships[npc.id] = 0;
            mgr.relationshipCarry[npc.id] = 0;
            for (let i = 0; i < 400; i++) {
                a = (a * 1103515245 + 12345) >>> 0;
                const amount = ((a >>> 3) % 1200) / 40 - 15; // -15 .. +15 in 0.025 steps
                mgr.modifyRelationship(npc.id, amount);
                const step = referenceModifyStep(frozen, amount, mult);
                frozen.rel = step.rel;
                frozen.carry = step.carry;
                expect(mgr.relationships[npc.id]).toBe(frozen.rel);
                expect(mgr.relationshipCarry[npc.id]).toBe(frozen.carry);
            }
        }
    });

    it('setRelationship stores the frozen clamp over edge values', () => {
        const mgr = freshManager();
        const npc = mgr.getAllNPCs()[0];
        for (const v of [-5, -0.4, 0, 0.5, 1.5, 49.5, 99.6, 100, 130, NaN]) {
            mgr.setRelationship(npc.id, v);
            const want = Number.isFinite(v) ? referenceSetValue(v) : mgr.relationships[npc.id];
            if (Number.isFinite(v)) expect(mgr.relationships[npc.id]).toBe(want);
        }
    });

    it('the gift gain taper matches the frozen steps across relationship levels', () => {
        for (const base of [5, 15]) {
            for (const rel of [0, 30, 60, 60.5, 70, 85, 85.5, 100]) {
                expect(giftGainFor(base, rel)).toBe(referenceGiftGain(base, rel));
            }
        }
    });
});
