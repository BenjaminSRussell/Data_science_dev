//! Project screen rules (src/js/helpers/ProjectHelpers.js). The coding session (energy, length,
//! ticks, when an hour passes, the clock shown, the bug-toast chance), one tick's work power,
//! training the AI (energy, cloud cost, data points spent), whether the office can be upgraded,
//! and the AI and stat bars. JS keeps the DOM, toasts, prompts and Math.random.
//!
//! Comparisons follow JS: NaN fails every comparison and min/max follow Math.min/max.

use crate::js_math;

/// Energy a coding session costs.
pub const WORK_ENERGY: f64 = 15.0;
/// Hours a coding session lasts.
pub const WORK_HOURS: f64 = 3.0;
/// Clicks per hour of a session.
pub const TICKS_PER_HOUR: f64 = 10.0;
/// Chance a click shows the "bug found" toast.
pub const BUG_CHANCE: f64 = 0.02;
/// Energy training the AI costs.
pub const TRAIN_ENERGY: f64 = 20.0;
/// Cloud compute cost of training the AI.
pub const TRAIN_COST: f64 = 50.0;
/// Data points one training spends at most.
pub const TRAIN_MAX_POINTS: f64 = 10.0;
/// Synthetic points used when none are banked.
pub const TRAIN_SYNTHETIC: f64 = 2.0;

/// Whether a click moves the game clock: every three hours of clicks.
pub fn tick_advances_time(tick: f64) -> bool {
    tick % (TICKS_PER_HOUR * 3.0) == 0.0
}

/// The session clock after `tick` clicks: [hours, minutes].
pub fn session_clock(tick: f64) -> [f64; 2] {
    [
        (tick / TICKS_PER_HOUR).floor(),
        js_math::round((tick % TICKS_PER_HOUR) * (60.0 / TICKS_PER_HOUR)),
    ]
}

/// A click shows the bug toast when its draw is under the chance.
pub fn bug_found(draw: f64) -> bool {
    draw < BUG_CHANCE
}

/// One click's work power: 5 plus half the intelligence (when there are stats), times 0.1,
/// times the task-speed bonus. JS passes `getStat('intelligence') || 0` and
/// `taskSpeed || 0`.
pub fn tick_power(has_stats: bool, intelligence: f64, task_speed: f64) -> f64 {
    let base = if has_stats { 5.0 + intelligence * 0.5 } else { 5.0 };
    base * 0.1 * (1.0 + task_speed / 100.0)
}

/// Whether the player can pay for cloud compute.
pub fn can_pay_training(money: f64) -> bool {
    money >= TRAIN_COST || money.is_nan()
}

/// Training's data: [points banked after, banked points spent, points trained on]. JS passes
/// `dataPoints || 0`. Up to ten banked points are spent; with none, two synthetic points train.
pub fn training_points(banked: f64) -> [f64; 3] {
    let banked = js_math::max(0.0, banked);
    let used = js_math::min(TRAIN_MAX_POINTS, banked);
    [banked - used, used, if used > 0.0 { used } else { TRAIN_SYNTHETIC }]
}

/// The office upgrade: 0 maxed (top office, or no price for the next), 1 affordable, 2 too
/// dear. `next_price` is NaN when the next office has no price.
pub fn office_upgrade(current: f64, office_count: f64, next_price: f64, money: f64) -> u32 {
    if current >= office_count - 1.0 || next_price.is_nan() {
        0
    } else if money < next_price {
        2
    } else {
        1
    }
}

/// The AI's XP bar width in percent, 0..100.
pub fn ai_xp_percent(xp: f64, to_next: f64) -> f64 {
    let pct = if to_next > 0.0 { xp / to_next * 100.0 } else { 0.0 };
    js_math::max(0.0, js_math::min(100.0, js_math::or_zero(pct)))
}

/// A stat's bar width in percent: capped at 100, 0 without a max level.
pub fn stat_percent(value: f64, max_level: f64) -> f64 {
    if max_level > 0.0 {
        js_math::min(100.0, value / max_level * 100.0)
    } else {
        0.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn session() {
        assert!(tick_advances_time(30.0) && !tick_advances_time(29.0));
        assert_eq!(session_clock(25.0), [2.0, 30.0]);
        assert!(bug_found(0.01) && !bug_found(0.02));
        assert_eq!(tick_power(true, 10.0, 50.0), 10.0 * 0.1 * 1.5);
        assert_eq!(tick_power(false, 10.0, 0.0), 0.5);
    }

    #[test]
    fn training_office_bars() {
        assert!(can_pay_training(50.0) && !can_pay_training(49.0));
        assert_eq!(training_points(25.0), [15.0, 10.0, 10.0]);
        assert_eq!(training_points(-3.0), [0.0, 0.0, 2.0]);
        assert_eq!(training_points(4.0), [0.0, 4.0, 4.0]);
        assert_eq!(office_upgrade(3.0, 4.0, 100.0, 1e9), 0);
        assert_eq!(office_upgrade(0.0, 4.0, f64::NAN, 1e9), 0);
        assert_eq!(office_upgrade(0.0, 4.0, 100.0, 99.0), 2);
        assert_eq!(office_upgrade(0.0, 4.0, 100.0, 100.0), 1);
        assert_eq!(ai_xp_percent(50.0, 200.0), 25.0);
        assert_eq!(ai_xp_percent(5.0, 0.0), 0.0);
        assert_eq!(ai_xp_percent(f64::NAN, 10.0), 0.0);
        assert_eq!(stat_percent(12.0, 10.0), 100.0);
    }
}
