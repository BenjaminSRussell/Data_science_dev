/**
 * DeepCharacterStories.js
 * Rich, detailed stories for each character
 * Dialogue reveals character depth and personal arcs
 */

import { tableDeepCharacterStories } from '../../wasm/core.js';
import { STORYLINE_CHARACTER_STORIES } from './StorylineCharacterStories.js';

// Table data lives in Rust: crates/ds-core/src/tables/deep_character_stories.rs
// (generated from the original literal). The storyline merge below and the lookup
// functions stay in JS. The object stays mutable, as before, because the merge adds to it.
export const CHARACTER_STORIES = tableDeepCharacterStories();

// Characters written up in story_line/*.txt (#817-#842). Hand-written
// entries (the Rust table above) take precedence.
for (const [npcId, entry] of Object.entries(STORYLINE_CHARACTER_STORIES)) {
    if (!CHARACTER_STORIES[npcId]) CHARACTER_STORIES[npcId] = entry;
}

/**
 * Get story reveal for character at relationship level
 */
export function getStoryReveal(npcId, relationshipLevel, topic = null) {
    const story = CHARACTER_STORIES[npcId];
    if (!story) return null;

    // Find the highest relationship level reveal that's been unlocked
    const reveals = story.storyReveals
        .filter(reveal => relationshipLevel >= reveal.relationshipLevel)
        .sort((a, b) => b.relationshipLevel - a.relationshipLevel);

    if (topic) {
        const topicReveal = reveals.find(r => r.topic === topic);
        if (topicReveal) return topicReveal;
        // If a specific topic was requested but not found at this level, return null
        // This allows the caller to fall back to personalStory
        return null;
    }

    return reveals[0] || null;
}

/**
 * Get character's personal story element
 */
export function getCharacterStory(npcId, element) {
    const story = CHARACTER_STORIES[npcId];
    if (!story || !story.personalStory) return null;

    return story.personalStory[element] || null;
}

