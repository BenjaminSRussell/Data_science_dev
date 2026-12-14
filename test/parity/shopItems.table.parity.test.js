/**
 * Parity: SHOP_ITEMS now comes from Rust (crates/ds-core/src/tables/shop_items.rs).
 * The frozen reference is the original JS literal; the live table must match it
 * key for key, in order, by Object.is, with the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/shopItems.js';
import * as reference from './reference/shopItems.js';

describe('shopItems table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live)).toEqual(Object.keys(reference));
    });

    it('SHOP_ITEMS matches the original literal', () => {
        // 17 rows x 8 keys
        expect(countLeaves(reference.SHOP_ITEMS)).toBeGreaterThanOrEqual(136);
        expect(live.SHOP_ITEMS.length).toBe(17);
        expect(tableDiffs(live.SHOP_ITEMS, reference.SHOP_ITEMS)).toEqual([]);
    });
});
