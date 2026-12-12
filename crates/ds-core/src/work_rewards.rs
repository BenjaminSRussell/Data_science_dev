//! workRewards rules (from src/js/game/work/workRewards.js): the one place
//! work systems hand out money and reputation. Earned money also counts as
//! weekly (taxable) income and lifetime earnings; reputation never goes
//! below 0. The JS wrapper keeps the gameState object and writes back only
//! the fields this returns.

use crate::js_math;

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Grant {
    /// Applied money (`money` after the finite check; 0 when not finite).
    pub money: f64,
    /// Applied reputation change (the new reputation minus the old one).
    pub reputation: f64,
    /// New values for the fields that change; None means leave the field alone.
    pub set_money: Option<f64>,
    pub set_weekly_income: Option<f64>,
    pub set_total_earned: Option<f64>,
    pub set_reputation: Option<f64>,
}

/// `Number(x)` as used by the original, with non-finite mapped to 0.
fn finite_or_zero(x: f64) -> f64 {
    if x.is_finite() { x } else { 0.0 }
}

/// `money`/`reputation` are the reward (already `Number(..)`, NaN allowed).
/// `money_in`, `weekly_in`, `total_in`, `reputation_in` are the current
/// gameState values (`Number(v) || 0`, NaN allowed).
pub fn grant(money: f64, reputation: f64, money_in: f64, weekly_in: f64, total_in: f64, reputation_in: f64) -> Grant {
    let pay = finite_or_zero(money);
    let mut out = Grant {
        money: pay,
        reputation: 0.0,
        set_money: None,
        set_weekly_income: None,
        set_total_earned: None,
        set_reputation: None,
    };
    if pay != 0.0 {
        out.set_money = Some(js_math::or_zero(money_in) + pay);
        if pay > 0.0 {
            out.set_weekly_income = Some(js_math::or_zero(weekly_in) + pay);
            out.set_total_earned = Some(js_math::or_zero(total_in) + pay);
        }
    }
    let rep = finite_or_zero(reputation);
    if rep != 0.0 {
        let before = js_math::or_zero(reputation_in);
        let after = js_math::max(0.0, before + rep);
        out.set_reputation = Some(after);
        out.reputation = after - before;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pay_counts_as_income_and_earnings() {
        let g = grant(50.0, 0.0, 10.0, 5.0, 100.0, 0.0);
        assert_eq!(g.set_money, Some(60.0));
        assert_eq!(g.set_weekly_income, Some(55.0));
        assert_eq!(g.set_total_earned, Some(150.0));
        assert_eq!(g.set_reputation, None);
    }

    #[test]
    fn losses_do_not_count_as_income() {
        let g = grant(-20.0, 0.0, 100.0, 5.0, 100.0, 0.0);
        assert_eq!(g.set_money, Some(80.0));
        assert_eq!(g.set_weekly_income, None);
        assert_eq!(g.set_total_earned, None);
    }

    #[test]
    fn reputation_floors_at_zero() {
        let g = grant(0.0, -50.0, 0.0, 0.0, 0.0, 20.0);
        assert_eq!(g.set_reputation, Some(0.0));
        assert_eq!(g.reputation, -20.0);
        let up = grant(0.0, 7.0, 0.0, 0.0, 0.0, 3.0);
        assert_eq!(up.set_reputation, Some(10.0));
        assert_eq!(up.reputation, 7.0);
    }

    #[test]
    fn non_finite_reward_is_zero_and_zero_changes_nothing() {
        let g = grant(f64::NAN, f64::INFINITY, 1.0, 1.0, 1.0, 1.0);
        assert_eq!(g.money, 0.0);
        assert_eq!(g.set_money, None);
        assert_eq!(g.set_reputation, None);
        assert_eq!(g.reputation, 0.0);
    }
}
