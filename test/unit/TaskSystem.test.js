import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TaskSystem } from '../../src/js/game/TaskSystem.js';
import { EconomySystem } from '../../src/js/game/EconomySystem.js';
import { BOSSES } from '../../src/js/data/bosses.js';

describe('TaskSystem', () => {
    let gameState;
    let taskSystem;

    beforeEach(() => {
        gameState = {
            rankIndex: 2,
            currentRank: { salaryMultiplier: 1.5 },
            characterStats: {}
        };
        taskSystem = new TaskSystem(gameState);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('getDifficultyForRank', () => {
        it('should start the lowest rank at difficulty 1', () => {
            expect(taskSystem.getDifficultyForRank(0)).toBe(1);
        });

        it('should reach the top of the scale at the highest rank', () => {
            expect(taskSystem.getDifficultyForRank(TaskSystem.MAX_RANK_INDEX)).toBe(9.7);
        });

        it('should clamp ranks outside 0..MAX_RANK_INDEX', () => {
            expect(taskSystem.getDifficultyForRank(-3)).toBe(1);
            expect(taskSystem.getDifficultyForRank(TaskSystem.MAX_RANK_INDEX + 4))
                .toBe(taskSystem.getDifficultyForRank(TaskSystem.MAX_RANK_INDEX));
        });

        it('should increase with rank', () => {
            for (let r = 1; r <= TaskSystem.MAX_RANK_INDEX; r++) {
                expect(taskSystem.getDifficultyForRank(r)).toBeGreaterThan(taskSystem.getDifficultyForRank(r - 1));
            }
        });
    });

    describe('generateNewTask', () => {
        it('should set and return a task whose difficulty fits the current rank band', () => {
            const task = taskSystem.generateNewTask();
            const target = taskSystem.getDifficultyForRank(gameState.rankIndex);
            expect(gameState.currentTask).toBe(task);
            expect(Math.abs(task.template.difficulty - target)).toBeLessThanOrEqual(TaskSystem.DIFFICULTY_TOLERANCE);
        });

        it('should fall back to generateFallbackTask when no task fits the band', () => {
            vi.spyOn(taskSystem, 'getDifficultyForRank').mockReturnValue(-100);
            const spy = vi.spyOn(taskSystem, 'generateFallbackTask');
            taskSystem.generateNewTask();
            expect(spy).toHaveBeenCalled();
        });
    });

    describe('pickBossFor', () => {
        it('should pick a boss from BOSSES by default', () => {
            const boss = TaskSystem.pickBossFor({ optimalChartTypes: ['bar'] });
            expect(BOSSES).toContain(boss);
        });

        it('should skip bosses who dislike the optimal chart type when others remain', () => {
            const bosses = [
                { name: 'Picky', preferences: { dislikesChartTypes: ['pie'] } },
                { name: 'Easygoing', preferences: {} }
            ];
            const boss = TaskSystem.pickBossFor({ optimalChartTypes: ['pie'] }, () => 0, bosses);
            expect(boss.name).toBe('Easygoing');
        });

        it('should make bosses who like the optimal chart type twice as likely', () => {
            const bosses = [
                { name: 'Fan', preferences: { likesChartTypes: ['bar'] } },
                { name: 'Neutral', preferences: {} }
            ];
            const template = { optimalChartTypes: ['bar'] };
            // weights are [2, 1]; the Fan owns rolls in [0, 2) out of 3
            expect(TaskSystem.pickBossFor(template, () => 0.5, bosses).name).toBe('Fan');
            expect(TaskSystem.pickBossFor(template, () => 0.8, bosses).name).toBe('Neutral');
        });
    });

    describe('generateData', () => {
        it('should generate four quarters for \'quarterly_sales\'', () => {
            const data = taskSystem.generateData({ dataType: 'quarterly_sales' });
            expect(data.columns).toEqual(['Quarter', 'Revenue', 'Expenses', 'Profit']);
            expect(data.rows).toHaveLength(4);
        });

        it('should fall back to quarterly sales for an unrecognized dataType', () => {
            const spy = vi.spyOn(taskSystem, 'generateQuarterlySalesData');
            const data = taskSystem.generateData({ dataType: 'unknown' });
            expect(spy).toHaveBeenCalled();
            expect(data.rows).toHaveLength(4);
        });
    });

    describe('createTaskFromTemplate', () => {
        it('should calculate potentialReward from the rank salary multiplier and difficulty', () => {
            const task = taskSystem.createTaskFromTemplate({ difficulty: 2, dataType: 'quarterly_sales' });
            const base = 100 * EconomySystem.salaryMultiplierFor(gameState.currentRank);
            expect(task.potentialReward).toBe(Math.round(base + 2 * 20));
        });

        it('should auto-pick a boss when none is passed', () => {
            const task = taskSystem.createTaskFromTemplate({ difficulty: 2, dataType: 'quarterly_sales' });
            expect(BOSSES).toContain(task.boss);
        });

        it('should default chart types to bar when the template has none', () => {
            const task = taskSystem.createTaskFromTemplate({ difficulty: 2, dataType: 'quarterly_sales' });
            expect(task.optimalChartTypes).toEqual(['bar']);
            expect(task.acceptableChartTypes).toEqual(['bar']);
        });
    });

    describe('handleTableSort', () => {
        beforeEach(() => {
            vi.spyOn(taskSystem, 'updateDataTable').mockImplementation(() => {});
        });

        it('should toggle sort direction on repeated same-colIndex', () => {
            taskSystem.currentTableData = { rows: [['B', 2], ['A', 1]] };
            taskSystem.handleTableSort(0);
            expect(taskSystem.currentTableData.rows[0][0]).toBe('A');
            taskSystem.handleTableSort(0);
            expect(taskSystem.currentTableData.rows[0][0]).toBe('B');
        });

        it('should sort numeric columns by value, not as strings', () => {
            taskSystem.currentTableData = { rows: [['x', 10], ['y', 9]] };
            taskSystem.handleTableSort(1);
            expect(taskSystem.currentTableData.rows[0][1]).toBe(9);
        });

        it('should no-op when currentTableData is unset', () => {
            taskSystem.handleTableSort(0);
            expect(taskSystem.updateDataTable).not.toHaveBeenCalled();
        });
    });

    describe('handleTableFilter', () => {
        beforeEach(() => {
            vi.spyOn(taskSystem, 'updateDataTable').mockImplementation(() => {});
        });

        it('should filter from originalTableData', () => {
            taskSystem.originalTableData = { rows: [['Alice', 1], ['Bob', 2]] };
            taskSystem.currentTableData = { rows: [...taskSystem.originalTableData.rows] };
            taskSystem.handleTableFilter('Alice');
            expect(taskSystem.currentTableData.rows).toEqual([['Alice', 1]]);
        });

        it('should allow filter undo by broader query', () => {
            taskSystem.originalTableData = { rows: [['Alice', 1], ['Bob', 2]] };
            taskSystem.currentTableData = { rows: [...taskSystem.originalTableData.rows] };
            taskSystem.handleTableFilter('Alice');
            taskSystem.handleTableFilter('');
            expect(taskSystem.currentTableData.rows).toEqual(taskSystem.originalTableData.rows);
        });

        it('should no-op when originalTableData is unset', () => {
            taskSystem.handleTableFilter('Alice');
            expect(taskSystem.updateDataTable).not.toHaveBeenCalled();
        });
    });
});
