/**
 * Frozen pre-port copy of NPCManager.limitRepeatPayout (FINISH item 30, dialogue-state and flag
 * handling). Operates on a plain { flags, payouts, currentNode } state so the parity test can
 * compare the effects object and the saved ledger after each call.
 */
export function referenceLimitRepeatPayout(state, currentConversationNode, choice, effects, today) {
    const rewarding = (Number(effects.money) > 0) || (Number(effects.reputation) > 0) ||
        Boolean(effects.xp) || (Number(effects.relationship) > 0);
    if (!rewarding) return effects;
    const strip = () => {
        if (Number(effects.money) > 0) delete effects.money;
        if (Number(effects.reputation) > 0) delete effects.reputation;
        if (Number(effects.relationship) > 0) delete effects.relationship;
        delete effects.xp;
        delete effects.xpAmount;
        return effects;
    };
    const flags = state.flags;
    if (effects.flag) return flags[effects.flag] ? strip() : effects;

    if (!state.payouts || typeof state.payouts !== 'object') state.payouts = {};
    const key = `${currentConversationNode || state.currentNode || 'root'}:${choice.text}`;
    if (state.payouts[key] === today) return strip();
    state.payouts[key] = today;
    return effects;
}
