/**
 * Parity for the bounded dialogue history (FINISH item 30, slice 2): the live recordInteraction
 * (Rust npcHistoryShouldTrim) must leave the same saved log and per-NPC history as the frozen
 * pre-port code over seeded sequences, including histories already longer than the cap.
 */
import { describe, it, expect } from 'vitest';
import { NPCManager } from '../../src/js/game/NPCManager.js';
import { referenceRecord } from './reference/NPCHistoryTrim.js';

function rng(seed) {
    let x = seed >>> 0;
    return () => {
        x = (x * 1664525 + 1013904223) >>> 0;
        return x / 4294967296;
    };
}

describe('NPC history parity (Rust/WASM vs frozen reference)', () => {
    it('keeps the same log and history as the frozen code over seeded sequences', () => {
        const r = rng(20261212);
        for (let run = 0; run < 300; run++) {
            const day = Math.floor(r() * 10);
            const mgr = new NPCManager({ timeManager: { totalDays: day } });
            const npcId = `npc${run % 4}`;
            // Some runs start from a saved state already longer than the cap
            const preload = Math.floor(r() * 26);
            const refHistory = {};
            const refState = { currentNode: 'root', flags: {}, history: [] };
            if (preload > 0) {
                const seeded = Array.from({ length: preload }, (_, i) => `old ${i}`);
                mgr.interactionHistory[npcId] = seeded.map((text) => ({ day: 0, text }));
                mgr.npcStates[npcId] = { currentNode: 'root', flags: {}, history: [...seeded] };
                refHistory[npcId] = seeded.map((text) => ({ day: 0, text }));
                refState.history = [...seeded];
            }
            const pushes = 1 + Math.floor(r() * 30);
            for (let i = 0; i < pushes; i++) {
                const text = `line ${run}-${i}`;
                mgr.recordInteraction(npcId, text);
                referenceRecord(refHistory, refState, npcId, day, text);
            }
            expect(mgr.interactionHistory[npcId]).toEqual(refHistory[npcId]);
            expect(mgr.npcStates[npcId].history).toEqual(refState.history);
        }
    });
});
