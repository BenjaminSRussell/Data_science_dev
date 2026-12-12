/**
 * Parity: ValidationUtils isPositive, isNonNegative and isInRange. The frozen
 * reference and the Rust-backed class must agree on numbers (NaN, infinities,
 * negative zero, fractions) and on mixed or non-number inputs, where the JS
 * keeps its original coercion.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/ValidationUtils.js';
import { ValidationUtils as rust } from '../../src/js/utils/ValidationUtils.js';

const VALUES = [
    undefined, null, NaN, Infinity, -Infinity, -0, 0, 0.5, -0.25, 1, -1, 2.5,
    1e12, -1e12, '5', '', 'abc', true, false, [], {}
];
const NUMBERS = VALUES.filter(v => typeof v === 'number');

describe('ValidationUtils numeric predicate parity (reference vs Rust)', () => {
    it('isPositive and isNonNegative agree for every value', () => {
        for (const v of VALUES) {
            expect(rust.isPositive(v), `isPositive ${String(v)}`).toBe(ref.ValidationUtils.isPositive(v));
            expect(rust.isNonNegative(v), `isNonNegative ${String(v)}`).toBe(ref.ValidationUtils.isNonNegative(v));
        }
    });

    it('isInRange agrees for numbers and for mixed inputs', () => {
        for (const a of VALUES) for (const b of VALUES) for (const c of VALUES) {
            expect(rust.isInRange(a, b, c), `isInRange ${String(a)} ${String(b)} ${String(c)}`)
                .toBe(ref.ValidationUtils.isInRange(a, b, c));
        }
    });

    it('isInRange agrees across all number triples', () => {
        for (const a of NUMBERS) for (const b of NUMBERS) for (const c of NUMBERS) {
            expect(rust.isInRange(a, b, c)).toBe(ref.ValidationUtils.isInRange(a, b, c));
        }
    });
});
