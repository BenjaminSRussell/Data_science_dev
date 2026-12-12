/**
 * Frozen pre-port copies of NPCDialogueLoader's stage and age-band cutoffs (playtest round 17
 * parity reference).
 */
export function referenceStageForLevel(relationshipLevel) {
    let stage = 'stranger';
    if (relationshipLevel >= 80) stage = 'close_friend';
    else if (relationshipLevel >= 60) stage = 'friend';
    else if (relationshipLevel >= 40) stage = 'acquaintance';
    else if (relationshipLevel >= 20) stage = 'friendly';
    return stage;
}

export function referenceAgeGroup(age) {
    if (age < 25) return 'young';
    if (age < 40) return 'adult';
    if (age < 60) return 'middle_aged';
    return 'elderly';
}
