//! Repeat-payout rules for NPC dialogue choices (src/js/game/NPCManager.js, limitRepeatPayout).
//! A choice pays its rewards at most once per in-game day, and a flagged one-off pays only while
//! its flag is unset. Costs and negative changes are never stripped. JS keeps the effect object
//! edits, the flag writes and the day ledger; this module only makes the decisions.

/// A choice has a reward when money or reputation or relationship is positive, or it grants XP
/// (`xp_truthy` is the JS truthiness of `effects.xp`).
pub fn is_rewarding(money: f64, reputation: f64, xp_truthy: bool, relationship: f64) -> bool {
    money > 0.0 || reputation > 0.0 || xp_truthy || relationship > 0.0
}

/// True when the rewards must be stripped. A flagged choice is stripped once its flag is set. An
/// unflagged choice is stripped when it already paid on `today` (`recorded_day` from the ledger).
pub fn payout_stripped(has_flag: bool, flag_set: bool, recorded_day: Option<f64>, today: f64) -> bool {
    if has_flag {
        flag_set
    } else {
        recorded_day == Some(today)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rewarding_needs_a_positive_gain_or_xp() {
        assert!(!is_rewarding(0.0, 0.0, false, 0.0));
        assert!(!is_rewarding(-5.0, -1.0, false, -2.0));
        assert!(is_rewarding(1.0, 0.0, false, 0.0));
        assert!(is_rewarding(0.0, 0.0, true, 0.0));
        assert!(is_rewarding(0.0, 0.0, false, 0.1));
        assert!(!is_rewarding(f64::NAN, f64::NAN, false, f64::NAN));
    }

    #[test]
    fn flagged_choice_strips_only_when_flag_set() {
        assert!(!payout_stripped(true, false, Some(3.0), 3.0));
        assert!(payout_stripped(true, true, None, 3.0));
    }

    #[test]
    fn unflagged_choice_strips_only_on_the_same_day() {
        assert!(payout_stripped(false, false, Some(3.0), 3.0));
        assert!(!payout_stripped(false, false, Some(2.0), 3.0));
        assert!(!payout_stripped(false, false, None, 3.0));
    }
}
