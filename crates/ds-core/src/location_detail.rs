//! Location feature cost rules (src/js/game/locations/LocationDetailSystem.js). A feature's time
//! slots are floored and kept at least 1; energy cost is floored and kept at least 0. Each falls
//! back to a second value when the first is absent. A money debit is the negative of a non-zero
//! feature cost, else a negative effect amount, else 0. NaN means "absent" (JS passes null for
//! non-finite input). JS keeps the feature tables, the string slot names and the bespoke actions.

/// Floored slot count, at least 1; uses `fallback` when `value` is absent or below 1.
pub fn slots_at_least_one(value: f64, fallback: f64) -> f64 {
    if !value.is_nan() && value >= 1.0 {
        return value.floor();
    }
    if !fallback.is_nan() && fallback >= 1.0 {
        return fallback.floor();
    }
    1.0
}

/// Floored energy cost, at least 0; uses `fallback` when `value` is absent or negative.
pub fn energy_cost_of(value: f64, fallback: f64) -> f64 {
    if !value.is_nan() && value >= 0.0 {
        return value.floor();
    }
    if !fallback.is_nan() && fallback >= 0.0 {
        return fallback.floor();
    }
    0.0
}

/// Money debit: -|feature cost| when the feature cost is non-zero, else a negative effect, else 0.
pub fn money_debit(feature_cost: f64, effect_money: f64) -> f64 {
    if !feature_cost.is_nan() && feature_cost != 0.0 {
        return -feature_cost.abs();
    }
    if !effect_money.is_nan() && effect_money < 0.0 {
        return effect_money;
    }
    0.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slots_floor_and_minimum_one() {
        assert_eq!(slots_at_least_one(2.9, 5.0), 2.0);
        assert_eq!(slots_at_least_one(0.5, 3.0), 3.0);
        assert_eq!(slots_at_least_one(f64::NAN, f64::NAN), 1.0);
    }

    #[test]
    fn energy_floor_and_minimum_zero() {
        assert_eq!(energy_cost_of(4.7, 9.0), 4.0);
        assert_eq!(energy_cost_of(-1.0, 2.0), 2.0);
        assert_eq!(energy_cost_of(f64::NAN, f64::NAN), 0.0);
    }

    #[test]
    fn money_debit_sign_rules() {
        assert_eq!(money_debit(40.0, 10.0), -40.0);
        assert_eq!(money_debit(-40.0, 0.0), -40.0);
        assert_eq!(money_debit(0.0, -15.0), -15.0);
        assert_eq!(money_debit(0.0, 15.0), 0.0);
        assert_eq!(money_debit(f64::NAN, f64::NAN), 0.0);
    }
}
