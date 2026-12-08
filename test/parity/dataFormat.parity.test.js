/**
 * Parity: the same inputs through the original JS dataFormat (frozen in
 * reference/) and the Rust/WASM port must give the same outputs.
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/dataFormat.js';
import * as rust from '../../src/js/utils/dataFormat.js';

// Deterministic PRNG so failures reproduce (mulberry32)
function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const CASES = 3000;
const KEYWORDS = ['revenue', 'expense', 'profit', 'money', 'cost', 'price', 'salary', 'budget', 'sales', '($)'];
const WORDS = ['Units', 'Region', 'Q1', 'Total', 'Avg', 'ÉLAN', 'Σales', '$', '(', ')', ' ', 'İ', 'ß', ''];

describe('dataFormat parity (JS original vs Rust/WASM)', () => {
    it('isCurrencyColumn', () => {
        const r = prng(1);
        const fixed = [null, undefined, 0, 1, NaN, '', 'Sales ($)', 'SALARY', 'cOsT basis', 'units', 'x ($)', { toString: () => 'Profit' }, ['price'], true];
        const inputs = [...fixed];
        for (let i = 0; i < CASES; i++) {
            const parts = [];
            const len = Math.floor(r() * 4);
            for (let j = 0; j < len; j++) {
                const pool = r() < 0.4 ? KEYWORDS : WORDS;
                let w = pool[Math.floor(r() * pool.length)];
                if (r() < 0.5) w = w.toUpperCase();
                if (r() < 0.2) w = w.slice(0, Math.floor(r() * w.length));
                parts.push(w);
            }
            inputs.push(parts.join(r() < 0.5 ? ' ' : ''));
        }
        for (const x of inputs) expect(rust.isCurrencyColumn(x), JSON.stringify(String(x))).toBe(js.isCurrencyColumn(x));
    });

    it('proportionalSplit', () => {
        const r = prng(2);
        const fixed = [
            [[], 100], [[1, 1, 1], 100], [[0, 0, 0], 10], [[-5, 5], 9], [['3', 'x', null, undefined, NaN, 2], 50],
            [[0.1, 0.2, 0.3], 1], [[1e9, 1], 7], [[1, 2, 3], 0], [[1, 2, 3], -10], [[2, 2], 7.5], [[1], 100]
        ];
        const inputs = fixed.map(([w, t]) => [w, t]);
        inputs.push([[3, 4, 5]]); // default total
        for (let i = 0; i < CASES; i++) {
            const n = Math.floor(r() * 12);
            const w = Array.from({ length: n }, () => {
                const k = r();
                if (k < 0.1) return 0;
                if (k < 0.15) return -r() * 10;
                if (k < 0.2) return String(Math.floor(r() * 50));
                if (k < 0.6) return Math.floor(r() * 100);
                return r() * 1000;
            });
            const t = r() < 0.8 ? Math.floor(r() * 1000) : Math.floor(r() * 200) - 100;
            inputs.push([w, t]);
        }
        for (const args of inputs) {
            expect(rust.proportionalSplit(...args), JSON.stringify(args)).toEqual(js.proportionalSplit(...args));
        }
    });

    it('boundedPartition with the same random stream', () => {
        const r = prng(3);
        const fixed = [[0, 100, 0, 100], [-1, 10, 0, 5], [5, 100, 10, 40], [3, 100, 50, 60], [4, 10, 3, 9], [1, 7, 7, 7], [6, 60, 10, 10]];
        const inputs = [...fixed];
        for (let i = 0; i < CASES; i++) {
            const n = Math.floor(r() * 10);
            const min = Math.floor(r() * 30);
            const max = min + Math.floor(r() * 40);
            const total = Math.floor(r() * (n * max + 20));
            inputs.push([n, total, min, max]);
        }
        inputs.forEach((args, i) => {
            const a = js.boundedPartition(...args, prng(1000 + i));
            const b = rust.boundedPartition(...args, prng(1000 + i));
            expect(b, JSON.stringify(args)).toEqual(a);
        });
    });

    it('returns plain arrays like the original', () => {
        expect(Array.isArray(rust.proportionalSplit([1, 2]))).toBe(true);
        expect(Array.isArray(rust.boundedPartition(3, 30, 5, 15))).toBe(true);
        const p = rust.boundedPartition(5, 100, 10, 40);
        expect(p.reduce((a, b) => a + b, 0)).toBe(100);
        expect(p.every(v => v >= 10 && v <= 40)).toBe(true);
    });

    it('propagates an error thrown by rand, like the original', () => {
        const boom = () => { throw new Error('boom'); };
        expect(() => js.boundedPartition(3, 30, 5, 15, boom)).toThrow('boom');
        expect(() => rust.boundedPartition(3, 30, 5, 15, boom)).toThrow('boom');
    });
});
