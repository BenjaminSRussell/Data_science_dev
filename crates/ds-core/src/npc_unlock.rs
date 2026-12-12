//! NPC unlock arithmetic (src/js/game/NPCManager.js). An ethics requirement is a minimum when it
//! is zero or positive, and a maximum when negative: the player is blocked when ethics is below a
//! minimum or above a maximum. Net worth is cash plus savings plus portfolio, less the loan. JS
//! keeps the other requirement checks, the gameState reads and the `|| 0` coercions.

/// True when the player's ethics fails the requirement.
pub fn ethics_blocks(ethics: f64, required: f64) -> bool {
    if required >= 0.0 {
        ethics < required
    } else {
        ethics > required
    }
}

/// Net worth: cash + savings + portfolio - loan.
pub fn net_worth(money: f64, savings: f64, portfolio: f64, loan: f64) -> f64 {
    money + savings + portfolio - loan
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn positive_requirement_is_a_minimum() {
        assert!(ethics_blocks(19.0, 20.0));
        assert!(!ethics_blocks(20.0, 20.0));
        assert!(!ethics_blocks(90.0, 20.0));
    }

    #[test]
    fn negative_requirement_is_a_maximum() {
        assert!(ethics_blocks(-1.0, -5.0));
        assert!(!ethics_blocks(-5.0, -5.0));
        assert!(!ethics_blocks(-9.0, -5.0));
    }

    #[test]
    fn net_worth_sums_assets_less_loan() {
        assert_eq!(net_worth(100.0, 50.0, 25.0, 40.0), 135.0);
    }
}
