/** Frozen pre-port copies of MapRoadSystem's offset and intersection rules (playtest round 21 parity reference). */
export function referenceWidthOffsets(width) {
    const w = Math.max(1, Math.floor(Number(width) || 1));
    const before = Math.floor((w - 1) / 2);
    const offsets = [];
    for (let o = -before; o < w - before; o++) offsets.push(o + 0);
    return offsets;
}

export function referenceIntersectionType(hx0, hx1, hy, vx, vy0, vy1) {
    let arms = 0;
    if (hx0 < vx) arms++;
    if (hx1 > vx) arms++;
    if (vy0 < hy) arms++;
    if (vy1 > hy) arms++;
    if (arms <= 1) return 'dead-end';
    if (arms === 3) return 'T-junction';
    return '4-way';
}
