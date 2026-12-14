/**
 * Parity: AI_HARDWARE now comes from Rust (crates/ds-core/src/tables/ai_hardware.rs);
 * getAllAIHardware and findAIHardwareById stay in JS. The frozen reference is the
 * original module; the live table must match it key for key, in order, by Object.is,
 * with the same frozen state, and the helpers must return the same results.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/aiHardware.js';
import * as reference from './reference/aiHardware.js';

describe('aiHardware table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live)).toEqual(Object.keys(reference));
    });

    it('AI_HARDWARE matches the original literal', () => {
        // 8 items x 6 keys
        expect(countLeaves(reference.AI_HARDWARE)).toBeGreaterThanOrEqual(48);
        expect(live.AI_HARDWARE.GPU.length).toBe(6);
        expect(live.AI_HARDWARE.ACCELERATOR.length).toBe(2);
        expect(tableDiffs(live.AI_HARDWARE, reference.AI_HARDWARE)).toEqual([]);
    });

    it('the JS helpers give the same results', () => {
        expect(tableDiffs(live.getAllAIHardware(), reference.getAllAIHardware())).toEqual([]);
        for (const id of ['gpu_basic', 'gpu_h100', 'tpu_v4', 'gaudi_accelerator', 'nope', undefined]) {
            expect(tableDiffs(live.findAIHardwareById(id), reference.findAIHardwareById(id))).toEqual([]);
        }
    });
});
