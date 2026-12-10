/** Frozen pre-port copies of NPCManager's choice gate and XP default (playtest round 34 parity reference). */
export function referenceUnlocked(relationship, requiredRelationship) {
    return !requiredRelationship || relationship >= requiredRelationship;
}

export function referenceLockedTree(relationship, need) {
    return Boolean(need && relationship < need);
}

export function referenceXpAmount(xpAmount) {
    return xpAmount || 20;
}
