/**
 * Frozen pre-port copy of the map unlock and follower rules (map progression, FINISH item 15).
 */
export function referenceMidUnlock(days, reputation, req) {
    return days >= (req.days || 0) && reputation >= (req.reputation || 0);
}

export function referenceEndUnlock(days, reputation, money, req) {
    return days >= (req.days || 0) && reputation >= (req.reputation || 0) && money >= (req.money || 0);
}

export function referenceFollow(relationship) {
    return relationship > 70;
}

export function referenceWillFollow(relationship, isRomance) {
    return relationship > 85 || isRomance;
}
