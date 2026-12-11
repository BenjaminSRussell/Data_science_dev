/**
 * Frozen pre-port copies of NPCManager's relationship arithmetic (playtest round 30 parity
 * reference): the modifyRelationship step, the setRelationship clamp and the gift gain taper.
 */
export function referenceModifyStep(state, amount, relationshipGain) {
    const exact = amount * relationshipGain + (state.carry || 0);
    const applied = Math.trunc(exact);
    let carry = Math.round((exact - applied) * 1000) / 1000;
    const before = state.rel || 0;
    const rel = Math.max(0, Math.min(100, before + applied));
    if ((rel === 100 && carry > 0) || (rel === 0 && carry < 0)) carry = 0;
    return { rel, carry };
}

export function referenceSetValue(v) {
    return Math.max(0, Math.min(100, Math.round(v)));
}

export function referenceGiftGain(baseGain, currentRel) {
    let adjustedGain = baseGain;
    if (currentRel > 60) adjustedGain = Math.max(3, baseGain * 0.5);
    if (currentRel > 85) adjustedGain = Math.max(2, baseGain * 0.3);
    return adjustedGain;
}
