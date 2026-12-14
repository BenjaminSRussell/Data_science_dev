import { describe, it, expect } from 'vitest';
import { COMPREHENSIVE_DATA_SCIENCE_TASKS } from '../../src/js/data/comprehensive_datascience_tasks.js';
import { COMPREHENSIVE_DATA_SCIENCE_TASKS as REF_TASKS } from './reference/comprehensive_datascience_tasks.js';
import { tableDiffs, countLeaves } from './tableParity.js';

describe('data/comprehensive_datascience_tasks.js table parity (Rust tables::comprehensive_tasks vs the original literal)', () => {
    it('COMPREHENSIVE_DATA_SCIENCE_TASKS is identical to the original literal', () => {
        expect(tableDiffs(COMPREHENSIVE_DATA_SCIENCE_TASKS, REF_TASKS)).toEqual([]);
    });

    it('is not vacuous', () => {
        // 32511 leaves in the reference, counting each array's length key
        expect(countLeaves(REF_TASKS)).toBeGreaterThanOrEqual(32511);
        expect(countLeaves(COMPREHENSIVE_DATA_SCIENCE_TASKS)).toBe(countLeaves(REF_TASKS));
        expect(REF_TASKS).toHaveLength(1000);
        expect(COMPREHENSIVE_DATA_SCIENCE_TASKS).toHaveLength(1000);
        expect(COMPREHENSIVE_DATA_SCIENCE_TASKS[999].id).toBe('ds_1000');
        expect(COMPREHENSIVE_DATA_SCIENCE_TASKS[500].difficulty).toBe(4);
        expect(COMPREHENSIVE_DATA_SCIENCE_TASKS[500].tools).toEqual(['Python 3.10', 'Pandas', 'Scikit-learn']);
    });
});
