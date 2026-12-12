/**
 * Shared helpers for task data tables and charts.
 * The logic is Rust (crates/ds-core/src/data_format.rs); this file only does
 * the JS-side argument coercion and turns typed arrays back into plain arrays.
 */
import * as core from '../wasm/core.js';

export function isCurrencyColumn(name) {
    return core.isCurrencyColumn(String(name || ''));
}

/**
 * Split `total` into integers proportional to `weights` that add up to
 * exactly `total` (largest remainder method) (#2427)
 */
export function proportionalSplit(weights, total = 100) {
    const w = Float64Array.from(weights.map(x => Number(x) || 0));
    return Array.from(core.proportionalSplit(w, Number(total)));
}

/**
 * Random integers in [min, max] that add up to `total`, e.g. five category
 * shares of 10-40% summing to 100 (#1855, #960). Falls back to an even
 * split when the bounds can't be met. `n` must be a whole number.
 */
export function boundedPartition(n, total, min, max, rand = Math.random) {
    if (n <= 0) return [];
    if (!Number.isSafeInteger(n)) throw new RangeError('Invalid array length');
    return Array.from(core.boundedPartition(n, Number(total), Number(min), Number(max), rand));
}
