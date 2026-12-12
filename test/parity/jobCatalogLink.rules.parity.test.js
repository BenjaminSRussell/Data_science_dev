/**
 * Parity: jobCatalogLink reputation and experience rules (item 5). reputationForTask and the
 * per-skill experience split now come from Rust/WASM. The frozen JS and the live functions must
 * agree on explicit and missing rewards, difficulties, and experience totals (including .5
 * rounding, NaN and negatives) over seeded inputs. The per-stat keys use the same skill names so
 * the comparison is on amounts.
 */
import { describe, it, expect } from 'vitest';
import { reputationForTask, splitExperience } from '../../src/js/game/work/jobCatalogLink.js';
import { referenceReputationForTask, referenceSplitExperience } from './reference/WorkRewardRules.js';

const SKILLS = ['python_sql', 'statistics', 'pandas', 'git', 'documentation'];

describe('jobCatalogLink rules parity', () => {
    it('reputationForTask matches the frozen JS over explicit and difficulty edge cases', () => {
        const tasks = [
            {}, { difficulty: 3 }, { difficulty: 0 }, { difficulty: '2' }, { difficulty: NaN },
            { reputationReward: 12, difficulty: 9 }, { reputationReward: 0, difficulty: 2 },
            { reputationReward: -4, difficulty: 2 }, { reputationReward: '7' }, { reputationReward: NaN },
            { reputationReward: Infinity, difficulty: 1 }, { difficulty: Infinity },
            { difficulty: 0.1 }, { difficulty: -3 },
        ];
        for (const task of tasks) {
            expect(Object.is(reputationForTask(task), referenceReputationForTask(task)), JSON.stringify(task)).toBe(true);
        }
    });

    it('splitExperience matches the frozen JS over seeded pools and skill counts', () => {
        let a = 606;
        for (let i = 0; i < 1000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const count = (a % SKILLS.length) + 1;
            const skills = SKILLS.slice(0, count);
            const total = ((a >>> 3) % 400) / 4 - 20; // quarter steps, some negative
            expect(splitExperience(skills, total)).toEqual(referenceSplitExperience(skills, total));
        }
        for (const total of [NaN, undefined, 0, 2.5, 3.5, -2.5]) {
            expect(splitExperience(SKILLS.slice(0, 3), total)).toEqual(referenceSplitExperience(SKILLS.slice(0, 3), total));
        }
    });
});
