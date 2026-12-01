/**
 * Unit tests for RealisticDialogueSystem
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RealisticDialogueSystem } from '../../src/js/game/RealisticDialogueSystem.js';

// Patterns end in ".", "..." or "...."; uncertain speech can add more. Compare without trailing dots.
const stripTrailingEllipsis = (text) => text.replace(/\.+$/, '');

describe('RealisticDialogueSystem', () => {
    let dialogueSystem;

    beforeEach(() => {
        dialogueSystem = new RealisticDialogueSystem();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('generateDialogue', () => {
        it('should generate strong happiness dialogue when emotion is happy and relationship is > 60', () => {
            const context = { emotion: 'happy', relationship: 70 };
            const dialogue = dialogueSystem.generateDialogue(context);
            expect(dialogueSystem.dialoguePatterns.happiness.strong).toContain(dialogue);
        });

        it('should generate strong anger dialogue when emotion is angry and relationship is < 30', () => {
            const context = { emotion: 'angry', relationship: 20 };
            const dialogue = dialogueSystem.generateDialogue(context);
            expect(dialogueSystem.dialoguePatterns.anger.strong).toContain(dialogue);
        });

        it('should generate high-concern dialogue when emotion is worried and relationship is > 50', () => {
            const context = { emotion: 'worried', relationship: 60 };
            const dialogue = dialogueSystem.generateDialogue(context);
            expect(dialogueSystem.dialoguePatterns.concern.high.map(stripTrailingEllipsis)).toContain(stripTrailingEllipsis(dialogue));
        });

        it('should generate low-concern dialogue when emotion is worried and relationship is <= 50', () => {
            const context = { emotion: 'worried', relationship: 40 };
            const dialogue = dialogueSystem.generateDialogue(context);
            expect(dialogueSystem.dialoguePatterns.concern.low.map(stripTrailingEllipsis)).toContain(stripTrailingEllipsis(dialogue));
        });

        it('should generate greeting dialogue based on personality', () => {
            const context = { emotion: 'neutral', relationship: 40, personality: 'friendly' };
            const dialogue = dialogueSystem.generateDialogue(context);
            expect(dialogueSystem.dialoguePatterns.greeting.friendly).toContain(dialogue);
        });
    });

    describe('getRandomPattern', () => {
        it('should return fallback pattern for unknown category', () => {
            const pattern = dialogueSystem.getRandomPattern('unknown', 'normal');
            expect(pattern).toBe('Hello.');
        });

        it('should return a pattern from the requested category and intensity', () => {
            const pattern = dialogueSystem.getRandomPattern('greeting', 'friendly');
            expect(dialogueSystem.dialoguePatterns.greeting.friendly).toContain(pattern);
        });
    });

    describe('generateBreakupDialogue', () => {
        it('should generate dialogue for ethics reason when relationship is > 60', () => {
            const dialogue = dialogueSystem.generateBreakupDialogue(70, 'ethics');
            expect(dialogue).toContain("I can't do this anymore");
        });

        it('should generate distinct dialogue for neglect reason', () => {
            const dialogue = dialogueSystem.generateBreakupDialogue(50, 'neglect');
            expect(dialogue).toContain("You're never around");
        });

        it('should generate distinct dialogue for money reason', () => {
            const dialogue = dialogueSystem.generateBreakupDialogue(50, 'money');
            expect(dialogue).toContain("I can't keep living like this");
        });

        it('should generate default dialogue for unknown reason', () => {
            const dialogue = dialogueSystem.generateBreakupDialogue(50, 'unknown');
            expect(dialogue).toContain("I think we need to talk");
        });
    });

    describe('generateEmotionalResponse', () => {
        it('should generate the positive response for help when relationship is > 60', () => {
            const response = dialogueSystem.generateEmotionalResponse('help', 'npc', 70);
            expect(response).toBe('Thank you so much. I really needed that.');
        });

        it('should generate the high-relationship response for betrayal when relationship is > 60', () => {
            const response = dialogueSystem.generateEmotionalResponse('betrayal', 'npc', 70);
            expect(response).toBe("I can't believe you did that. I trusted you.");
        });

        it('should generate the low-relationship response for betrayal when relationship is <= 60', () => {
            const response = dialogueSystem.generateEmotionalResponse('betrayal', 'npc', 30);
            expect(response).toBe('I knew I couldn\'t trust you. This confirms it.');
        });

        it('should generate default response for unknown action', () => {
            const response = dialogueSystem.generateEmotionalResponse('unknown', 'npc', 50);
            expect(response).toBe('I see.');
        });
    });

    describe('addNaturalSpeech', () => {
        it('should add filler word when casual and random is > 0.7', () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.8);
            const speech = dialogueSystem.addNaturalSpeech('Hello', 'casual');
            expect(speech).toMatch(/um|like|you know|I mean/);
        });

        it('should add trailing ellipsis when random is > 0.8', () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.9);
            const speech = dialogueSystem.addNaturalSpeech('Hello', 'casual');
            expect(speech).toContain('...');
        });

        it('should not add filler word when casual and random is <= 0.7', () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.6);
            const speech = dialogueSystem.addNaturalSpeech('Hello', 'casual');
            expect(speech).toBe('Hello');
        });

        it('should not add trailing ellipsis when random is <= 0.8', () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.7);
            const speech = dialogueSystem.addNaturalSpeech('Hello', 'casual');
            expect(speech).not.toContain('...');
        });
    });
});
