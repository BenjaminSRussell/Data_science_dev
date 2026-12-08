/**
 * Parity: ContractSystem.validMultiplier from the frozen reference and the
 * Rust-backed class must agree on every value: null, undefined, empty and
 * padded strings, booleans, NaN, infinities, negative, fractional and
 * out-of-range numbers, and numeric strings.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/ContractSystem.js';
import * as rust from '../../src/js/game/contracts/ContractSystem.js';

const VALUES = [
    undefined, null, '', ' ', '0', '5', '5.0001', '-0', '2.5', 'abc', '  3 ',
    NaN, Infinity, -Infinity, -0, 0, 0.0001, 1, 2.5, 4.999, 5, 5.0001, -0.5, 6,
    true, false, [], [2], {}
];

describe('ContractSystem.validMultiplier parity (Rust range vs original JS)', () => {
    it('returns the same value for every input', () => {
        for (const v of VALUES) {
            expect(rust.ContractSystem.validMultiplier(v), `value ${String(v)}`)
                .toStrictEqual(ref.ContractSystem.validMultiplier(v));
        }
    });
});
