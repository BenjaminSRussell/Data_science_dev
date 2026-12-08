/**
 * Parity: AITrainingStoryline.updateTrainingProgress epoch count (#3065). The frozen
 * reference is the original JS; the live method takes the completed epochs from Rust
 * (aiEpochForProgress). JS keeps the project lookup, the progress write and the
 * completion step at 100. Seeded progress and epoch values (including missing, NaN and
 * string epochs) must leave the same project record.
 */
import { describe, it, expect } from 'vitest';
import { AITrainingStoryline as RefStory } from './reference/AITrainingStoryline.js';
import { AITrainingStoryline as LiveStory } from '../../src/js/game/ai/AITrainingStoryline.js';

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

const EPOCHS = [undefined, null, NaN, 0, 1, 3, 8, 12, '6', 'x'];

function run(Cls, projectSeed) {
    const project = { id: 'p', progress: 0, epochs: projectSeed.epochs, currentEpoch: -1 };
    const story = new Cls({});
    story.universityLab = { currentProjects: [project] };
    story.updateTrainingProgress('p', projectSeed.progress);
    return project;
}

describe('AITrainingStoryline.updateTrainingProgress parity', () => {
    it('sets the completed epochs exactly as the original JS', () => {
        const r = prng(65);
        for (let i = 0; i < 400; i++) {
            const input = {
                progress: Math.round(r() * 9999) / 100,
                epochs: r() < 0.8 ? Math.floor(r() * 15) : EPOCHS[Math.floor(r() * EPOCHS.length)]
            };
            expect(run(LiveStory, input)).toStrictEqual(run(RefStory, input));
        }
    });
});
