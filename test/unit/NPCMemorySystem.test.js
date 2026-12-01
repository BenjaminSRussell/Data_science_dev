import { describe, it, expect, beforeEach } from 'vitest';
import { NPCMemorySystem } from '../../src/js/game/NPCMemorySystem.js';

// Roster the NPC manager knows about. Ids not in here are not relevant to any decision.
const ROSTER = {
    alex_rivera: { id: 'alex_rivera', type: 'friend', personality: 'neutral' },
    vinnie_shark: { id: 'vinnie_shark', type: 'criminal', personality: 'neutral' },
    the_broker: { id: 'the_broker', type: 'criminal', personality: 'neutral' },
    professor_higgins: { id: 'professor_higgins', type: 'mentor', personality: 'professional' },
    emma_bloom: { id: 'emma_bloom', type: 'friend', personality: 'generous' }
};

function makeGameState(roster = ROSTER) {
    return {
        timeManager: { totalDays: 0 },
        storylineManager: {
            // Any decision id is known; the recorder only needs a truthy decision
            getDecision: (id) => ({ id })
        },
        npcManager: {
            getNPC: (id) => roster[id] || null
        }
    };
}

describe('NPCMemorySystem', () => {
    let npcMemorySystem;
    let gameState;

    beforeEach(() => {
        gameState = makeGameState();
        npcMemorySystem = new NPCMemorySystem(gameState);
    });

    describe('recordDecision', () => {
        it('should record the decision for each explicitly given NPC', () => {
            const decisionId = 'criminal_opportunity';
            const choice = 'accept';
            const npcIds = ['alex_rivera', 'vinnie_shark'];

            npcMemorySystem.recordDecision(decisionId, choice, npcIds);

            npcIds.forEach(npcId => {
                const memory = npcMemorySystem.getNPCMemory(npcId);
                expect(memory.decisions).toHaveLength(1);
                expect(memory.decisions[0].decisionId).toBe(decisionId);
                expect(memory.decisions[0].choice).toBe(choice);
            });
        });

        it('should only record for NPCs who care about the decision when no NPC is given', () => {
            npcMemorySystem.recordDecision('criminal_opportunity', 'accept');

            // Criminal contacts care, and ethical NPCs hear about the unethical choice
            ['vinnie_shark', 'the_broker', 'professor_higgins', 'emma_bloom'].forEach(npcId => {
                expect(npcMemorySystem.getNPCMemory(npcId).decisions).toHaveLength(1);
            });
            // Alex does not care about this decision
            expect(npcMemorySystem.getNPCMemory('alex_rivera').decisions).toHaveLength(0);
        });

        it('should not record anything when the storyline does not know the decision', () => {
            gameState.storylineManager.getDecision = () => null;
            npcMemorySystem.recordDecision('unknown_decision', 'accept', 'vinnie_shark');
            expect(npcMemorySystem.getNPCMemory('vinnie_shark').decisions).toHaveLength(0);
        });
    });

    describe('findRelevantNPCs', () => {
        it('should skip relevant NPCs that are not in the roster', () => {
            const sparse = makeGameState({ vinnie_shark: ROSTER.vinnie_shark });
            const system = new NPCMemorySystem(sparse);
            expect(system.findRelevantNPCs('criminal_opportunity', 'reject')).toEqual(['vinnie_shark']);
        });
    });

    describe('getNPCMemory', () => {
        it('should return a sensible empty/default structure for an NPC with no recorded memory', () => {
            const memory = npcMemorySystem.getNPCMemory('non_existent_npc');
            expect(memory).toEqual({ decisions: [], reactions: [] });
        });
    });

    describe('generateReaction', () => {
        it('should generate a reaction for a criminal NPC to a decision it has memory of', () => {
            const npc = ROSTER.vinnie_shark;
            const decision = { decisionId: 'criminal_opportunity', choice: 'accept' };
            const reaction = npcMemorySystem.generateReaction(npc, decision, { id: 'criminal_opportunity' }, 30);

            expect(reaction).not.toBeNull();
            expect(reaction.text).toBeDefined();
            expect(reaction.relationshipChange).toBe(10);
            expect(reaction.tone).toBe('approving');
        });

        it('should return null when no reaction rule matches the decision', () => {
            const npc = ROSTER.vinnie_shark;
            const decision = { decisionId: 'non_existent_decision', choice: 'accept' };
            const reaction = npcMemorySystem.generateReaction(npc, decision, { id: 'non_existent_decision' }, 30);
            expect(reaction).toBeNull();
        });
    });
});
