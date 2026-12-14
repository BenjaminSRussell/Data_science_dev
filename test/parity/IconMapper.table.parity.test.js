/**
 * Data-tier parity: ICON_MAP from src/js/utils/IconMapper.js now comes from Rust
 * (crates/ds-core/src/tables/icon_map.rs). The frozen reference is the original
 * JS literal; the live export must match it key for key, value for value
 * (Object.is), with the same prototype and frozen state. getTextIcon and
 * getIconClass stay in JS and must answer the same for every input, including
 * inherited keys such as `constructor` that the `ICON_MAP[emoji]` lookup sees.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/utils/IconMapper.js';
import * as reference from './reference/IconMapper.js';

function outcome(fn, arg) {
    try {
        return { value: fn(arg) };
    } catch (e) {
        return { error: `${e.name}: ${e.message}` };
    }
}

describe('IconMapper.js table parity', () => {
    it('ICON_MAP matches the original literal', () => {
        expect(tableDiffs(live.ICON_MAP, reference.ICON_MAP)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.ICON_MAP)).toBeGreaterThanOrEqual(35);
        expect(countLeaves(live.ICON_MAP)).toBeGreaterThanOrEqual(35);
        expect(Object.keys(live.ICON_MAP).length).toBe(35);
        expect(Object.getPrototypeOf(live.ICON_MAP)).toBe(Object.prototype);
    });

    it('getTextIcon and getIconClass answer the same for every input', () => {
        const inputs = [
            ...Object.keys(reference.ICON_MAP),
            ...Object.values(reference.ICON_MAP),
            null, undefined, '', 'unknown', '\u{1F575}\u{FE0F}\u{FE0F}',
            'constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf', 0, 1
        ];
        for (const input of inputs) {
            for (const name of ['getTextIcon', 'getIconClass']) {
                const a = outcome(live[name], input);
                const b = outcome(reference[name], input);
                expect(Object.is(a.value, b.value), `${name}(${String(input)})`).toBe(true);
                expect(a.error, `${name}(${String(input)})`).toBe(b.error);
            }
        }
    });
});
