import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GitHubIssuesSystem } from '../../src/js/game/github/GitHubIssuesSystem.js';

describe('GitHubIssuesSystem', () => {
    let issuesSystem;

    beforeEach(() => {
        issuesSystem = new GitHubIssuesSystem({
            characterStats: { getStat: vi.fn(() => 100) }
        });
    });

    describe('assignIssue', () => {
        it('should return success false and message "Issue not found" for unknown issueId', () => {
            const result = issuesSystem.assignIssue(999);
            expect(result).toEqual({ success: false, message: 'Issue not found' });
        });

        it('should assign issue to player and set assignedAt for valid unassigned issue', () => {
            const issueId = 1;
            issuesSystem.openIssues.push({ id: issueId, title: 'Test Issue', assignee: null, assignedAt: null, difficulty: 'easy' });
            const result = issuesSystem.assignIssue(issueId);
            expect(result).toMatchObject({ success: true });
            const issue = issuesSystem.openIssues.find(i => i.id === issueId);
            expect(issue.assignee).toBe('player');
            expect(typeof issue.assignedAt).toBe('number');
        });

        it('should return success false and message "Issue already assigned" for already-assigned issue', () => {
            const issueId = 1;
            issuesSystem.openIssues.push({ id: issueId, title: 'Test Issue', assignee: 'otherPlayer', assignedAt: Date.now(), difficulty: 'easy' });
            const result = issuesSystem.assignIssue(issueId);
            expect(result).toEqual({ success: false, message: 'Issue already assigned' });
            const issue = issuesSystem.openIssues.find(i => i.id === issueId);
            expect(issue.assignee).toBe('otherPlayer');
            expect(typeof issue.assignedAt).toBe('number');
        });
    });
});