/**
 * Parity: GitHubIssuesSystem.awardSkillXP stat gains (#3066). The frozen reference is
 * the original JS; the live method rounds each stat's summed XP to a whole point with a
 * floor of 1 in Rust (githubStatGain). JS keeps the skill-to-stat map, the per-skill
 * split and the XP writes. Seeded issues (every difficulty, unknown difficulties, skill
 * lists of every size, unknown skills, missing skills) must produce the same gains and
 * the same addExperience calls.
 */
import { describe, it, expect } from 'vitest';
import { GitHubIssuesSystem as RefGH, SKILL_STATS, ISSUE_XP } from './reference/GitHubIssuesSystem.js';
import { GitHubIssuesSystem as LiveGH } from '../../src/js/game/github/GitHubIssuesSystem.js';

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

const DIFFICULTIES = [...Object.keys(ISSUE_XP), undefined, 'bogus'];
const SKILLS = [...Object.keys(SKILL_STATS), 'unknown_skill'];

function award(Cls, issue) {
    const calls = [];
    const gh = new Cls({ characterStats: { addExperience: (stat, xp) => calls.push([stat, xp]) } });
    const gains = gh.awardSkillXP(issue);
    return { gains, calls };
}

describe('GitHubIssuesSystem.awardSkillXP parity', () => {
    it('awards the same stat gains as the original JS across seeded issues', () => {
        const r = prng(66);
        for (let i = 0; i < 400; i++) {
            const n = Math.floor(r() * 4);
            const skills = r() < 0.1
                ? undefined
                : Array.from({ length: n }, () => SKILLS[Math.floor(r() * SKILLS.length)]);
            const issue = {
                difficulty: DIFFICULTIES[Math.floor(r() * DIFFICULTIES.length)],
                skills
            };
            expect(award(LiveGH, issue)).toStrictEqual(award(RefGH, issue));
        }
    });
});
