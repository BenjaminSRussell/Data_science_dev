//! Credit still available at the bank (src/js/ui/UIUpdater.js updateBankScreen, #938).
//! Without a bank system the limit is 1000 plus 100 per reputation point, scaled by the
//! credit score over 500, less the loan, never below 0. JS keeps the bank-system branch,
//! the reads and the DOM writes.

use crate::js_math;

/// Available credit: max(0, floor((1000 + reputation * 100) * (credit_score / 500)) - loan).
pub fn available_credit(reputation: f64, credit_score: f64, loan: f64) -> f64 {
    let limit = 1000.0 + reputation * 100.0;
    js_math::max(0.0, (limit * (credit_score / 500.0)).floor() - loan)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn neutral_score_gives_the_limit_less_the_loan() {
        assert_eq!(available_credit(0.0, 500.0, 200.0), 800.0);
    }

    #[test]
    fn reputation_raises_the_limit() {
        assert_eq!(available_credit(5.0, 500.0, 0.0), 1500.0);
    }

    #[test]
    fn never_below_zero() {
        assert_eq!(available_credit(0.0, 500.0, 5000.0), 0.0);
    }
}
