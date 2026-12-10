//! NPC dialogue choice rules (src/js/game/NPCManager.js). A choice is available when it has no
//! relationship requirement (absent, zero or NaN) or the relationship meets it; a choice that
//! needs more than the player has is shown locked. An XP reward with no amount grants 20. A stat
//! grant applies only when positive. JS keeps the dialogue trees, the stage list, the payout-day
//! bookkeeping and the side effects.

/// Relationship gate: no requirement (0 or NaN) means available; otherwise relationship >= required.
pub fn choice_unlocked(relationship: f64, required: f64) -> bool {
    if required == 0.0 || required.is_nan() {
        return true;
    }
    relationship >= required
}

/// XP amount for a choice's reward: the given amount, or 20 when it is absent (0, NaN).
pub fn choice_xp_amount(amount: f64) -> f64 {
    if amount == 0.0 || amount.is_nan() { 20.0 } else { amount }
}

/// A stat grant applies only for a positive amount.
pub fn choice_stat_grant_applies(amount: f64) -> bool {
    amount > 0.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn absent_requirement_always_unlocked() {
        assert!(choice_unlocked(0.0, 0.0));
        assert!(choice_unlocked(0.0, f64::NAN));
    }

    #[test]
    fn requirement_is_inclusive() {
        assert!(choice_unlocked(20.0, 20.0));
        assert!(!choice_unlocked(19.9, 20.0));
    }

    #[test]
    fn xp_defaults_to_twenty() {
        assert_eq!(choice_xp_amount(0.0), 20.0);
        assert_eq!(choice_xp_amount(f64::NAN), 20.0);
        assert_eq!(choice_xp_amount(35.0), 35.0);
    }

    #[test]
    fn stat_grant_only_when_positive() {
        assert!(choice_stat_grant_applies(3.0));
        assert!(!choice_stat_grant_applies(0.0));
        assert!(!choice_stat_grant_applies(-2.0));
        assert!(!choice_stat_grant_applies(f64::NAN));
    }
}
