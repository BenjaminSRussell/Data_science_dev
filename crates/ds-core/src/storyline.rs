//! Storyline rules (src/js/game/StorylineManager.js). Which act the story is in, the week a
//! decision is logged under, story progress, a gamble's outcome, the demotion when fired, which
//! decisions money and ethics open, and the cooldown between decision checks. JS keeps the
//! decision table, texts, consequences of money and reputation, and the act screens.
//!
//! Comparisons follow JS: NaN fails every comparison and min/max follow Math.min/max.

use crate::js_math;

/// Days at which the story moves to the mid, late and endgame acts.
pub const ACT_DAYS: [f64; 3] = [30.0, 90.0, 180.0];
/// Reputation that moves the story to the mid and late acts early.
pub const ACT_REPUTATION: [f64; 2] = [1000.0, 5000.0];
/// Milliseconds between decision checks.
pub const DECISION_COOLDOWN_MS: f64 = 30000.0;
/// Money above which the startup investment is offered.
pub const INVESTMENT_MONEY: f64 = 20000.0;
/// Ethics below which the criminal opportunity is offered.
pub const CRIMINAL_ETHICS: f64 = -20.0;

/// The act (0 early, 1 mid, 2 late, 3 endgame): the later of what the days and the
/// reputation reach. JS passes `totalDays || 0` and `reputation || 0`.
pub fn act(days: f64, reputation: f64) -> u32 {
    let by_days = ACT_DAYS.iter().position(|t| days < *t).map_or(3, |i| i as u32);
    let by_rep = if reputation >= ACT_REPUTATION[1] {
        2
    } else if reputation >= ACT_REPUTATION[0] {
        1
    } else {
        0
    };
    by_days.max(by_rep)
}

/// The week a decision is logged under.
pub fn decision_week(days: f64) -> f64 {
    (days / 7.0).floor()
}

/// Story progress after a decision, capped at 100.
pub fn progress_after(progress: f64, gained: f64) -> f64 {
    js_math::min(100.0, progress + gained)
}

/// Whether a gamble is won: its draw is under the chance (JS passes `Number(chance) || 0`).
pub fn gamble_won(draw: f64, chance: f64) -> bool {
    draw < chance
}

/// The rank after being fired: one lower, never below 0. JS passes `Number(rankIndex) || 0`.
pub fn demoted_rank(rank: f64) -> f64 {
    js_math::max(0.0, rank - 1.0)
}

/// Whether the startup investment is offered (money above 20,000).
pub fn investment_open(money: f64) -> bool {
    money > INVESTMENT_MONEY
}

/// Whether the criminal opportunity is offered (ethics below -20).
pub fn criminal_open(ethics: f64) -> bool {
    ethics < CRIMINAL_ETHICS
}

/// Whether enough time has passed since the last decision check.
pub fn check_due(now: f64, last: f64, cooldown: f64) -> bool {
    let waited = now - last;
    waited >= cooldown || waited.is_nan() || cooldown.is_nan()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acts_and_rules() {
        assert_eq!(act(0.0, 0.0), 0);
        assert_eq!(act(30.0, 0.0), 1);
        assert_eq!(act(10.0, 5000.0), 2);
        assert_eq!(act(200.0, 1000.0), 3);
        assert_eq!(act(f64::NAN, f64::NAN), 3);
        assert_eq!(decision_week(13.0), 1.0);
        assert_eq!(progress_after(95.0, 10.0), 100.0);
        assert!(gamble_won(0.2, 0.5) && !gamble_won(0.5, 0.5));
        assert_eq!(demoted_rank(0.0), 0.0);
        assert_eq!(demoted_rank(3.0), 2.0);
        assert!(investment_open(20001.0) && !investment_open(20000.0));
        assert!(criminal_open(-21.0) && !criminal_open(-20.0));
        assert!(check_due(30000.0, 0.0, 30000.0) && !check_due(29999.0, 0.0, 30000.0));
    }
}
