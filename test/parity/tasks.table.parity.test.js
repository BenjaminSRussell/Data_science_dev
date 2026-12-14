import { describe, it, expect } from 'vitest';
import { TASKS } from '../../src/js/data/tasks.js';
import { TASKS as REF_TASKS } from './reference/tasks.js';
import { tableDiffs, countLeaves } from './tableParity.js';

describe('data/tasks.js table parity (Rust tables::tasks vs the original literal)', () => {
    it('TASKS is identical to the original literal', () => {
        expect(tableDiffs(TASKS, REF_TASKS)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(REF_TASKS)).toBeGreaterThanOrEqual(860);
        expect(REF_TASKS).toHaveLength(66);
        expect(TASKS).toHaveLength(66);
        expect(TASKS[65].id).toBe('mlops_dashboard');
    });
});
