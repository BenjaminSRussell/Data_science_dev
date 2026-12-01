import { describe, it, expect } from 'vitest';
import { EnhancedDialogueSystem } from '../../src/js/game/dialogue/EnhancedDialogueSystem.js';
import { CHARACTER_STORIES } from '../../src/js/game/dialogue/DeepCharacterStories.js';

describe('EnhancedDialogueSystem with Emma Bloom', () => {
    const emma = { id: 'emma_bloom', name: 'Emma Bloom', personality: 'friendly' };
    const dialogueSystem = new EnhancedDialogueSystem();

    const nodeText = (tree, id) => String(tree.nodes.get(id)?.text ?? '');

    it('has a story entry for Emma Bloom', () => {
        expect(CHARACTER_STORIES.emma_bloom).toBeDefined();
    });

    it('builds a root greeting that names the character at the stranger stage', () => {
        const tree = dialogueSystem.buildEnhancedTree(emma, 0);
        expect(tree.npcId).toBe('emma_bloom');
        expect(nodeText(tree, 'root')).toContain('Emma Bloom');
        expect(nodeText(tree, 'ask_about_work')).toContain('Work');
    });

    it('unlocks the background reveal at the acquaintance level', () => {
        const tree = dialogueSystem.buildEnhancedTree(emma, 25);
        expect(nodeText(tree, 'story_background')).toContain('I\'ve always loved books.');
        expect(nodeText(tree, 'story_quiet')).toContain('I know I\'m quiet.');
    });

    it('does not expose the secret reveal before the close relationship level', () => {
        const tree = dialogueSystem.buildEnhancedTree(emma, 25);
        expect(tree.nodes.has('story_secret')).toBe(false);
    });

    it('unlocks the secret reveal at a high relationship level', () => {
        const tree = dialogueSystem.buildEnhancedTree(emma, 60);
        expect(nodeText(tree, 'story_secret')).toContain('Under a pseudonym.');
        expect(nodeText(tree, 'story_dream')).toContain('digitize historical documents');
    });

    it('includes the story phase nodes for the full arc', () => {
        const tree = dialogueSystem.buildEnhancedTree(emma, 60);
        for (const phase of ['phase_phase_1', 'phase_phase_2', 'phase_phase_3', 'phase_phase_4']) {
            expect(tree.nodes.has(phase)).toBe(true);
        }
    });
});
