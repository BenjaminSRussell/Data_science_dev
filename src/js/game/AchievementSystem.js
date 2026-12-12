/**
 * AchievementSystem.js
 * Milestone achievements built from state the game already tracks (#258).
 * Earned achievements live in gameState.completedAchievements (saved with
 * GameState), each as { id, day, earnedAt }, and are never awarded twice.
 */

import { achievementsNewlyEarned } from '../wasm/core.js';

// Names and descriptions are content; the unlock conditions run in Rust
// (crates/ds-core/src/achievements.rs), keyed by id.
export const ACHIEVEMENTS = [
    { id: 'first_task', name: 'Hello, World', description: 'Complete your first chart request' },
    { id: 'first_promotion', name: 'Moving Up', description: 'Earn your first promotion' },
    { id: 'perfect_chart', name: 'Pixel Perfect', description: 'Deliver a perfect-score chart' },
    { id: 'earned_10k', name: 'Five Figures', description: 'Earn $10,000 in total' },
    { id: 'first_project', name: 'Freelancer', description: 'Finish a freelance project' },
    { id: 'close_friend', name: 'Inner Circle', description: 'Become close friends with someone (relationship 80+)' },
    { id: 'first_crime', name: 'Off the Books', description: 'Commit your first crime' },
    { id: 'first_year', name: 'One Year In', description: 'Survive a full year in the city' },
    { id: 'chief_data_officer', name: 'The Top', description: 'Reach Chief Data Officer' }
];

/** The numbers the unlock conditions read, from the game state (NaN allowed). */
function achievementStats(gs) {
    return {
        tasksCompleted: Number(gs.tasksCompleted),
        rankIndex: Number(gs.rankIndex),
        perfectScores: Number(gs.perfectScores),
        totalEarned: Number(gs.totalEarned),
        completedProjects: (gs.projectSystem?.completedProjects || []).length,
        relationships: Object.values(gs?.npcManager?.relationships || {}).map(Number),
        crimesCommitted: Number(gs.crimeSystem?.crimesCommitted),
        totalDays: Number(gs.timeManager?.totalDays)
    };
}

export class AchievementSystem {
    /**
     * Award every achievement whose condition now holds and that hasn't been
     * earned yet.
     * @param {object} gameState
     * @returns {Array<{id: string, name: string, description: string}>} newly earned
     */
    static check(gameState) {
        if (!gameState) return [];
        if (!Array.isArray(gameState.completedAchievements)) gameState.completedAchievements = [];
        const have = gameState.completedAchievements
            .map(a => (typeof a === 'string' ? a : a?.id))
            .filter(id => typeof id === 'string');
        const ids = achievementsNewlyEarned(achievementStats(gameState), have);
        const earned = [];
        for (const id of ids) {
            const a = ACHIEVEMENTS.find(x => x.id === id);
            gameState.completedAchievements.push({
                id,
                day: Number(gameState.timeManager?.totalDays) || 0,
                earnedAt: Date.now()
            });
            earned.push({ id, name: a.name, description: a.description });
        }
        return earned;
    }

    /** Saved achievement list, cleaned of junk and duplicates */
    static normalize(list) {
        if (!Array.isArray(list)) return [];
        const seen = new Set();
        const out = [];
        for (const entry of list) {
            const id = typeof entry === 'string' ? entry : entry?.id;
            if (typeof id !== 'string' || seen.has(id)) continue;
            seen.add(id);
            out.push(typeof entry === 'string' ? { id, day: 0, earnedAt: 0 } : { ...entry, id });
        }
        return out;
    }

    /**
     * Badge rows for the stats screen. These are the only producers of the
     * .achievement* rules in components.css (#1668).
     * @param {ParentNode|null} container
     * @param {Array} completed saved completedAchievements (ids or {id})
     */
    static renderBadges(container, completed) {
        if (!container) return;
        const have = new Set(
            (Array.isArray(completed) ? completed : [])
                .map(entry => (typeof entry === 'string' ? entry : entry?.id))
                .filter(id => typeof id === 'string')
        );
        container.replaceChildren(...ACHIEVEMENTS.map(a => {
            const unlocked = have.has(a.id);
            const root = document.createElement('div');
            root.className = unlocked ? 'achievement unlocked' : 'achievement';
            root.dataset.achievement = a.id;
            root.setAttribute('role', 'listitem');
            const icon = document.createElement('div');
            icon.className = 'achievement-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = unlocked ? '★' : '○';
            const info = document.createElement('div');
            info.className = 'achievement-info';
            const name = document.createElement('div');
            name.className = 'achievement-name';
            name.textContent = a.name;
            const desc = document.createElement('div');
            desc.className = 'achievement-desc';
            desc.textContent = a.description;
            info.append(name, desc);
            root.append(icon, info);
            return root;
        }));
    }
}
