/**
 * Parity: NPCDialogueLoader stage and age-band cutoffs (item 3). Both now come from Rust/WASM
 * (dialogueStageForLevel, npcAgeGroup). The frozen JS and the live methods must agree at every
 * boundary, on NaN, and on a seeded sweep of levels and ages.
 */
import { describe, it, expect } from 'vitest';
import { NPCDialogueLoader } from '../../src/js/game/dialogue/NPCDialogueLoader.js';
import { referenceStageForLevel, referenceAgeGroup } from './reference/NPCDialogueThresholds.js';

const LEVELS = [-5, 0, 19.99, 20, 39.5, 40, 59.9, 60, 79.99, 80, 100, NaN];
const AGES = [0, 24, 24.5, 25, 39, 40, 59, 60, 90, NaN];

describe('NPCDialogueLoader cutoffs parity', () => {
    it('getDialogueForStage picks the same stage as the frozen JS at every level', () => {
        const loader = new NPCDialogueLoader();
        const stages = {
            stranger: { id: 'stranger' }, friendly: { id: 'friendly' }, acquaintance: { id: 'acquaintance' },
            friend: { id: 'friend' }, close_friend: { id: 'close_friend' },
        };
        loader.loadedDialogues.set('npc', { stages });
        for (const level of LEVELS) {
            const picked = loader.getDialogueForStage('npc', level);
            expect(picked).toBe(stages[referenceStageForLevel(level)]);
        }
    });

    it('getAgeGroup matches the frozen JS over boundaries and a seeded sweep', () => {
        const loader = new NPCDialogueLoader();
        for (const age of AGES) {
            expect(loader.getAgeGroup(age)).toBe(referenceAgeGroup(age));
        }
        let a = 1234;
        for (let i = 0; i < 2000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const age = (a % 9000) / 100;
            expect(loader.getAgeGroup(age)).toBe(referenceAgeGroup(age));
        }
    });
});
