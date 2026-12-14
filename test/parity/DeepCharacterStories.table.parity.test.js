/**
 * Data-tier parity: the hand-written CHARACTER_STORIES entries from
 * src/js/game/dialogue/DeepCharacterStories.js now come from Rust
 * (crates/ds-core/src/tables/deep_character_stories.rs, generated from the literal).
 * The frozen reference is the original JS file; the live export must match it key for
 * key, string for string (Object.is), with the same extensible state. The storyline
 * merge and the lookup functions stay in JS.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import { tableDeepCharacterStories } from '../../src/js/wasm/core.js';
import * as live from '../../src/js/game/dialogue/DeepCharacterStories.js';
import * as reference from './reference/DeepCharacterStories.js';

const HAND_WRITTEN = [
    'professor_higgins', 'sarah_martinez', 'mike_johnson', 'lisa_wong', 'emma_bloom', 'alex_rivera',
    'david_chen', 'donna_delight', 'brad_sterling', 'jordan_kim', 'flora_bloom', 'bob_bagel',
];

describe('DeepCharacterStories.js table parity', () => {
    it('CHARACTER_STORIES (after the storyline merge) matches the original', () => {
        expect(tableDiffs(live.CHARACTER_STORIES, reference.CHARACTER_STORIES)).toEqual([]);
    });

    it('the Rust table alone equals the hand-written literal entries', () => {
        const expected = {};
        for (const k of HAND_WRITTEN) expected[k] = reference.CHARACTER_STORIES[k];
        const rust = tableDeepCharacterStories();
        expect(Object.keys(rust)).toEqual(HAND_WRITTEN);
        expect(tableDiffs(rust, expected)).toEqual([]);
        // 372 leaves (each array's length counted), taken from the reference literal.
        expect(countLeaves(expected)).toBe(372);
        expect(countLeaves(rust)).toBe(372);
    });

    it('is not vacuous', () => {
        expect(Object.keys(reference.CHARACTER_STORIES).slice(0, 12)).toEqual(HAND_WRITTEN);
        expect(countLeaves(reference.CHARACTER_STORIES)).toBeGreaterThanOrEqual(372);
        expect(countLeaves(live.CHARACTER_STORIES)).toBeGreaterThanOrEqual(372);
    });

    it('stays a mutable plain object, and the lookups still work', () => {
        expect(Object.getPrototypeOf(live.CHARACTER_STORIES)).toBe(Object.prototype);
        expect(Object.isFrozen(live.CHARACTER_STORIES)).toBe(false);
        expect('phases' in live.CHARACTER_STORIES.professor_higgins).toBe(false);
        expect(live.getStoryReveal('emma_bloom', 45, 'secret')).toEqual(reference.getStoryReveal('emma_bloom', 45, 'secret'));
        expect(live.getCharacterStory('bob_bagel', 'dream')).toBe(reference.getCharacterStory('bob_bagel', 'dream'));
    });
});
