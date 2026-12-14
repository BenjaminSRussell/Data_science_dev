/**
 * Data-tier parity: STORYLINE_CHARACTER_STORIES from src/js/game/dialogue/StorylineCharacterStories.js
 * now comes from Rust (crates/ds-core/src/tables). The frozen reference is the original JS literal;
 * the live export must match it key for key, value for value (Object.is), with the same frozen state.
 * Every story string must survive byte for byte (quotes, em dashes, accented letters).
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/game/dialogue/StorylineCharacterStories.js';
import * as reference from './reference/StorylineCharacterStories.js';

describe('StorylineCharacterStories.js table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live)).toEqual(Object.keys(reference));
    });

    it('STORYLINE_CHARACTER_STORIES matches the original literal', () => {
        expect(tableDiffs(live.STORYLINE_CHARACTER_STORIES, reference.STORYLINE_CHARACTER_STORIES)).toEqual([]);
    });

    it('serializes to the same JSON text', () => {
        expect(JSON.stringify(live.STORYLINE_CHARACTER_STORIES))
            .toBe(JSON.stringify(reference.STORYLINE_CHARACTER_STORIES));
    });

    it('is not vacuous', () => {
        // 26 NPCs x (8 personalStory strings + 5 reveals x 3 fields + 1 array length) = 624
        expect(countLeaves(reference.STORYLINE_CHARACTER_STORIES)).toBeGreaterThanOrEqual(624);
        expect(countLeaves(live.STORYLINE_CHARACTER_STORIES)).toBeGreaterThanOrEqual(624);
        expect(Object.keys(live.STORYLINE_CHARACTER_STORIES).length).toBe(26);
    });

    it('keeps the non-ASCII characters', () => {
        const text = JSON.stringify(live.STORYLINE_CHARACTER_STORIES);
        expect(text).toContain('\u2014');
        expect(text).toContain('\u00f1');
        expect(live.STORYLINE_CHARACTER_STORIES.bella_lux.personalStory.relationship).toBe('Single" (for the engagement).');
    });
});
