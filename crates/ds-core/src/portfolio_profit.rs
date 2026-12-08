//! Portfolio profit margin (src/js/game/InvestmentEcommerceSystem.js
//! getPortfolioSummary, #1982). The profit over the initial investment as a percentage
//! (0 when there was no positive investment), rounded to two decimals. JS keeps the
//! portfolio value update and the profit subtraction.

use crate::js_math;

/// Profit as a percentage of the initial investment, rounded to two decimals.
pub fn profit_percent(profit: f64, initial_investment: f64) -> f64 {
    let raw = if initial_investment > 0.0 {
        (profit / initial_investment) * 100.0
    } else {
        0.0
    };
    js_math::round(raw * 100.0) / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn margin_is_profit_over_investment() {
        assert_eq!(profit_percent(25.0, 100.0), 25.0);
    }

    #[test]
    fn margin_rounds_to_two_decimals() {
        assert_eq!(profit_percent(1.0, 3.0), 33.33);
    }

    #[test]
    fn no_positive_investment_gives_zero() {
        assert_eq!(profit_percent(50.0, 0.0), 0.0);
        assert_eq!(profit_percent(50.0, -10.0), 0.0);
        assert_eq!(profit_percent(50.0, f64::NAN), 0.0);
    }
}
