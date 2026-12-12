/**
 * Parity: EnhancedDialogueSystem (port item 23). The relationship gates (how deep a talk goes,
 * the greeting and answer bands, unlocked reveals, open story phases) now come from Rust/WASM
 * (enhanced_dialogue.rs). The frozen pre-port class and the live one must build the same
 * dialogue trees and lines for every story NPC over a sweep of relationship levels and flags.
 */
import { describe, it, expect } from 'vitest';
import { EnhancedDialogueSystem } from '../../src/js/game/dialogue/EnhancedDialogueSystem.js';
import { ReferenceEnhancedDialogueSystem } from './reference/EnhancedDialogueSystem.js';
import { CHARACTER_STORIES } from '../../src/js/game/dialogue/DeepCharacterStories.js';

const LEVELS = [NaN, undefined, null, -5, 0, 9, 9.99, 10, 24, 25, 39, 40, 49, 50, 59, 60, 74, 75, 100, '30', Infinity];

// Trees hold class instances; compare their plain data.
const plain = (x) => JSON.parse(JSON.stringify(x ?? null));

function flagSets(story) {
    const sets = [{}];
    const all = {};
    for (const phase of story.phases || []) {
        for (const opt of phase.options || []) if (opt.flag) all[opt.flag] = true;
        sets.push({ ...all });
        sets.push({ [`${phase.id}_complete`]: true });
    }
    return sets;
}

describe('EnhancedDialogueSystem parity', () => {
    const ids = Object.keys(CHARACTER_STORIES);

    it('covers the story NPCs', () => {
        expect(ids.length).toBeGreaterThan(0);
    });

    it('builds the same trees and lines at every level and flag set', () => {
        const live = new EnhancedDialogueSystem();
        const ref = new ReferenceEnhancedDialogueSystem();
        for (const id of [...ids, 'nobody']) {
            const story = CHARACTER_STORIES[id];
            const npc = { id, name: story?.name || 'Pat Doe' };
            for (const level of LEVELS) {
                for (const flags of story ? flagSets(story) : [{}]) {
                    const at = `${id} level ${String(level)} flags ${JSON.stringify(flags)}`;
                    for (const meet of [undefined, true, false]) {
                        expect(live.getGreetingForLevel(npc, level, { isFirstMeeting: meet }), at)
                            .toBe(ref.getGreetingForLevel(npc, level, { isFirstMeeting: meet }));
                    }
                    let a, b;
                    try { a = plain(live.buildEnhancedTree(npc, level, flags)); } catch (e) { a = `throws ${e.message}`; }
                    try { b = plain(ref.buildEnhancedTree(npc, level, flags)); } catch (e) { b = `throws ${e.message}`; }
                    expect(a, at).toStrictEqual(b);
                    if (story) {
                        expect(plain(live.getActivePhase(npc, story, level, flags)), at)
                            .toStrictEqual(plain(ref.getActivePhase(npc, story, level, flags)));
                        expect(live.getUnlockedReveals(story, level), at).toStrictEqual(ref.getUnlockedReveals(story, level));
                        if (story.personalStory) {
                            expect(live.getWorkResponse(npc, story, level), at).toBe(ref.getWorkResponse(npc, story, level));
                            expect(live.getLifeResponse(npc, story, level), at).toBe(ref.getLifeResponse(npc, story, level));
                            expect(live.getPersonalInsight(npc, story, level), at).toBe(ref.getPersonalInsight(npc, story, level));
                        }
                    }
                }
            }
        }
    });
});
