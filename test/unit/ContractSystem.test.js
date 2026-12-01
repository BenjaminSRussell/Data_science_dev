import { describe, it, expect, beforeEach } from 'vitest';
import { ContractSystem, CONTRACT_CATEGORIES } from '../../src/js/game/contracts/ContractSystem.js';
import { GameState } from '../../src/js/game/GameState.js';

const makeContract = (overrides = {}) => ({
    id: 'c1',
    category: 'DATA_ENTRY',
    basePay: 100,
    difficulty: 1,
    timeRequired: 4,
    requirements: { reputation: 0, stats: {} },
    bonusConditions: [],
    ...overrides
});

describe('ContractSystem', () => {
    let gameState;
    let contractSystem;
    let stats;

    beforeEach(() => {
        gameState = new GameState();
        stats = {};
        gameState.characterStats = { getStat: (id) => stats[id] ?? 0 };
        contractSystem = new ContractSystem(gameState);
    });

    describe('refreshContracts()', () => {
        it('only offers categories the player has reputation for', () => {
            gameState.reputation = 0;
            contractSystem.refreshContracts();

            const offered = contractSystem.getAvailableContracts();
            expect(offered.length).toBeGreaterThan(0);
            expect(offered.every(c => c.category === 'DATA_ENTRY')).toBe(true);
        });

        it('unlocks higher-tier categories as reputation grows', () => {
            gameState.reputation = 100;
            contractSystem.refreshContracts();

            const offered = contractSystem.getAvailableContracts();
            expect(offered.every(c => CONTRACT_CATEGORIES[c.category].minReputation <= 100)).toBe(true);
            expect(offered.some(c => c.category === 'DATA_ANALYSIS')).toBe(true);
        });
    });

    describe('acceptContract(contractId)', () => {
        it('rejects when reputation is insufficient', () => {
            gameState.reputation = 20;
            contractSystem.availableContracts = [makeContract({ requirements: { reputation: 30, stats: {} } })];

            expect(contractSystem.acceptContract('c1')).toMatchObject({ success: false, reason: 'Insufficient reputation' });
        });

        it('rejects when stats are insufficient', () => {
            gameState.reputation = 30;
            stats.intelligence = 4;
            contractSystem.availableContracts = [makeContract({ requirements: { reputation: 0, stats: { intelligence: 5 } } })];

            const result = contractSystem.acceptContract('c1');
            expect(result.success).toBe(false);
            expect(result.reason).toContain('Insufficient intelligence');
        });

        it('rejects an unknown contractId', () => {
            contractSystem.availableContracts = [];

            expect(contractSystem.acceptContract('missing')).toMatchObject({ success: false, reason: 'Contract not found' });
        });

        it('accepts a valid contract and tracks it as active', () => {
            contractSystem.availableContracts = [makeContract()];

            expect(contractSystem.acceptContract('c1').success).toBe(true);
            expect(contractSystem.availableContracts).toHaveLength(0);
            expect(contractSystem.activeContracts).toHaveLength(1);
            expect(contractSystem.activeContracts[0]).toMatchObject({ id: 'c1', status: 'active', progress: 0 });
        });
    });

    describe('checkBonusCondition()', () => {
        it('returns true for skill_requirement when the skill is met', () => {
            stats.skill = 10;
            expect(contractSystem.checkBonusCondition({ type: 'skill_requirement', skill: 'skill', value: 5 })).toBe(true);
        });

        it('returns false for skill_requirement when the skill is short', () => {
            stats.skill = 4;
            expect(contractSystem.checkBonusCondition({ type: 'skill_requirement', skill: 'skill', value: 5 })).toBe(false);
        });

        it('returns true for reputation_threshold when reputation qualifies', () => {
            gameState.reputation = 60;
            expect(contractSystem.checkBonusCondition({ type: 'reputation_threshold', value: 50 })).toBe(true);
        });

        it('returns false for reputation_threshold when reputation is short', () => {
            gameState.reputation = 40;
            expect(contractSystem.checkBonusCondition({ type: 'reputation_threshold', value: 50 })).toBe(false);
        });

        it('returns true for perfect_quality when delivered quality meets the bar', () => {
            expect(contractSystem.checkBonusCondition({ type: 'perfect_quality', value: 90 }, { quality: 95 })).toBe(true);
        });

        it('returns false for perfect_quality when delivered quality is below the bar', () => {
            expect(contractSystem.checkBonusCondition({ type: 'perfect_quality', value: 90 }, { quality: 80 })).toBe(false);
        });

        it('leaves early_completion to completeContract', () => {
            expect(contractSystem.checkBonusCondition({ type: 'early_completion', value: 5 })).toBe(false);
        });
    });

    describe('completeContract(contractId)', () => {
        const startActive = (overrides = {}) => {
            contractSystem.activeContracts = [{
                ...makeContract(),
                acceptedDay: 1,
                deadlineDay: 1,
                progress: 4,
                status: 'active',
                ...overrides
            }];
        };

        it('refuses to pay out before the work is finished', () => {
            startActive({ progress: 0 });

            const result = contractSystem.completeContract('c1');
            expect(result).toMatchObject({ success: false, reason: 'Contract work is not finished' });
            expect(gameState.money).toBe(100);
        });

        it('grants the base reward', () => {
            startActive();

            const result = contractSystem.completeContract('c1');
            expect(result).toMatchObject({ success: true, pay: 100, bonuses: [] });
            expect(gameState.money).toBe(200);
        });

        it('grants a bonus when a bonus condition is met', () => {
            gameState.reputation = 60;
            startActive({
                bonusConditions: [{ type: 'reputation_threshold', value: 50, multiplier: 0.5 }]
            });

            const result = contractSystem.completeContract('c1');
            expect(result.pay).toBe(150);
            expect(result.bonuses).toEqual([{ type: 'reputation_threshold', amount: 50 }]);
            expect(gameState.money).toBe(250);
        });

        it('grants the early completion bonus when finished before the deadline', () => {
            startActive({ deadlineDay: 5 });

            const result = contractSystem.completeContract('c1');
            // 4 days early on a 4-day job: 10% of basePay
            expect(result.pay).toBeCloseTo(110);
            expect(result.bonuses.map(b => b.type)).toEqual(['early_completion']);
        });

        it('does not grant a bonus when its condition is not met', () => {
            stats.skill = 10;
            startActive({
                bonusConditions: [{ type: 'skill_requirement', skill: 'skill', value: 50, multiplier: 0.5 }]
            });

            const result = contractSystem.completeContract('c1');
            expect(result.pay).toBe(100);
            expect(result.bonuses).toEqual([]);
        });
    });
});
