/**
 * Frozen pre-port copy of NPCMemorySystem.currentWeek (playtest round 10 parity reference).
 */
export function referenceCurrentWeek(gameState) {
    return Math.floor((gameState.timeManager?.totalDays || 0) / 7);
}
