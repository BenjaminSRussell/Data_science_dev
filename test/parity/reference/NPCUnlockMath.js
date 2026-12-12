/** Frozen pre-port copies of NPCManager's ethics gate and net worth (playtest round 31 parity reference). */
export function referenceEthicsBlocks(ethics, required) {
    return required >= 0 ? ethics < required : ethics > required;
}

export function referenceNetWorth(money, savings, portfolio, loan) {
    return (money || 0) + savings + portfolio - loan;
}
