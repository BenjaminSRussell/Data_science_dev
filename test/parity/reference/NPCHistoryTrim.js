/**
 * Frozen pre-port copy of NPCManager.recordInteraction's bounded logs (FINISH item 30, slice 2):
 * the saved log and the per-NPC history each keep the last 20 entries.
 */
export function referenceRecord(interactionHistory, state, npcId, day, text) {
    if (!interactionHistory[npcId]) interactionHistory[npcId] = [];
    interactionHistory[npcId].push({ day, text });
    if (interactionHistory[npcId].length > 20) interactionHistory[npcId].shift();
    if (!Array.isArray(state.history)) state.history = [];
    state.history.push(text);
    if (state.history.length > 20) state.history.shift();
}
