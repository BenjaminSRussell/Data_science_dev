/**
 * workRewards.js
 * The one place work systems (ProjectSystem, ContractSystem,
 * RealWorldTaskSystem) hand out money and reputation, so the bookkeeping
 * can't drift between them again (#267):
 * - earned money also counts as weekly (taxable) income and lifetime
 *   earnings (#1989)
 * - reputation never goes below 0 (#1115)
 * The rules run in Rust (crates/ds-core/src/work_rewards.rs); this wrapper
 * writes back only the fields the rules say changed.
 */
import { workRewardGrant } from '../../wasm/core.js';

/**
 * @param {object} gameState
 * @param {{money?: number, reputation?: number}} reward
 * @returns {{money: number, reputation: number}} what was actually applied
 */
export function grantWorkReward(gameState, { money = 0, reputation = 0 } = {}) {
    if (!gameState) return { money: 0, reputation: 0 };
    const g = workRewardGrant(
        Number(money),
        Number(reputation),
        Number(gameState.money),
        Number(gameState.weeklyIncome),
        Number(gameState.totalEarned),
        Number(gameState.reputation)
    );
    if (g.setMoney != null) gameState.money = g.setMoney;
    if (g.setWeeklyIncome != null) gameState.weeklyIncome = g.setWeeklyIncome;
    if (g.setTotalEarned != null) gameState.totalEarned = g.setTotalEarned;
    if (g.setReputation != null) gameState.reputation = g.setReputation;
    return { money: g.money, reputation: g.reputation };
}
