/**
 * Frozen pre-port copy of StoryBeatsSystem.checkBeatTrigger and the getNextBeat rank
 * (story beat gating, FINISH item 13). The parity test compares the live class with this.
 */
export function referenceCheckBeatTrigger(gameState, trigger) {
    switch (trigger.type) {
        case 'job_obtained':
            return Boolean(gameState.currentJob) === (trigger.condition !== false);
        case 'task_completed':
            return (gameState.tasksCompleted || 0) >= (trigger.count || 1);
        case 'rank_increase': {
            const currentRank = gameState.rankIndex || 0;
            if (trigger.from === undefined && trigger.to === undefined) return false;
            if (trigger.from !== undefined && !(currentRank > trigger.from)) return false;
            if (trigger.to !== undefined && !(currentRank >= trigger.to)) return false;
            return true;
        }
        case 'rent_paid':
            return (Number(gameState.rentPaymentsMade) || 0) >= (trigger.week || 1);
        case 'money_threshold':
            return (gameState.money || 0) >= (trigger.amount || 0);
        case 'reputation_threshold':
            return (gameState.reputation || 0) >= (trigger.amount || 0);
        case 'ethics_extreme': {
            const ethics = Number(gameState.characterStats?.ethics) || 0;
            return Math.abs(ethics) >= (trigger.threshold || 30);
        }
        case 'days_threshold':
            return ((gameState.timeManager?.totalDays) || 0) >= (trigger.days || 180);
        default:
            return false;
    }
}

export function referenceBeatRank(required, inCurrentPhase) {
    return (required ? 0 : 2) + (inCurrentPhase ? 0 : 1);
}
