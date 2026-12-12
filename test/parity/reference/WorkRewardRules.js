/**
 * Frozen pre-port copies of jobCatalogLink's reputation and experience-split rules (playtest
 * round 19 parity reference).
 */
import { resolveSkillStat } from '../../../src/js/game/work/jobCatalogLink.js';

export function referenceReputationForTask(task) {
    const explicit = Number(task?.reputationReward);
    if (Number.isFinite(explicit) && explicit >= 0) return explicit;
    return Math.max(1, (Number(task?.difficulty) || 1) * 5);
}

export function referenceSplitExperience(skills, total) {
    const list = Array.isArray(skills) ? skills : Object.keys(skills || {});
    const xpByStat = {};
    const amount = Math.round(Number(total) || 0);
    if (!list.length || amount <= 0) return xpByStat;
    const per = Math.floor(amount / list.length);
    let remainder = amount - per * list.length;
    for (const skill of list) {
        const stat = resolveSkillStat(skill); // unchanged by the port
        const share = per + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
        if (share > 0) xpByStat[stat] = (xpByStat[stat] || 0) + share;
    }
    return xpByStat;
}
