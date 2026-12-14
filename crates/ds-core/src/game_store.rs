//! State rules of the Zustand game store (src/js/store/gameStore.js): the money floor in
//! subtractMoney, the rank cap in incrementRank and the software quality multipliers.
//! The progress-to-next-rank clamp reuses `rank_progress`. JS keeps the store plumbing,
//! persistence, rank lookups, `toFixed` formatting, array membership tests and argument
//! coercion (including the `rankIndex + 1` that may concatenate a string).

use crate::js_math;
use wasm_bindgen::prelude::*;

/// `Math.max(0, money - amount)`: spending never takes money below zero. NaN stays NaN.
pub fn subtract_money(money: f64, amount: f64) -> f64 {
    js_math::max(0.0, money - amount)
}

/// `Math.min(rankIndex + 1, RANKS.length - 1)`, given the already-added (and coerced)
/// next index: the rank never passes the last one.
pub fn next_rank_index(next_index: f64, last_index: f64) -> f64 {
    js_math::min(next_index, last_index)
}

/// Quality multipliers from owned software, in the order
/// `[visualClarity, dataAccuracy, chartAppropriateness, speedBonus]`. The additions run in
/// the same order as the JS so the float sums are bit-identical.
pub fn software_quality_multipliers(
    ide_pro: bool,
    automl: bool,
    cloud_basic: bool,
    enterprise_db: bool,
    neural_arch: bool,
) -> [f64; 4] {
    let mut visual_clarity = 1.0;
    let mut data_accuracy = 1.0;
    let mut chart_appropriateness = 1.0;
    let mut speed_bonus = 0.0;
    if ide_pro {
        visual_clarity += 0.05;
        data_accuracy += 0.03;
    }
    if automl {
        speed_bonus += 0.10;
        chart_appropriateness += 0.03;
    }
    if cloud_basic {
        data_accuracy += 0.05;
        speed_bonus += 0.05;
    }
    if enterprise_db {
        data_accuracy += 0.08;
        chart_appropriateness += 0.02;
    }
    if neural_arch {
        visual_clarity += 0.10;
        chart_appropriateness += 0.08;
        data_accuracy += 0.05;
    }
    [visual_clarity, data_accuracy, chart_appropriateness, speed_bonus]
}

#[wasm_bindgen(js_name = storeSubtractMoney)]
pub fn store_subtract_money_wasm(money: f64, amount: f64) -> f64 {
    subtract_money(money, amount)
}

#[wasm_bindgen(js_name = storeNextRankIndex)]
pub fn store_next_rank_index_wasm(next_index: f64, last_index: f64) -> f64 {
    next_rank_index(next_index, last_index)
}

#[wasm_bindgen(js_name = storeSoftwareMultipliers)]
pub fn store_software_multipliers_wasm(
    ide_pro: bool,
    automl: bool,
    cloud_basic: bool,
    enterprise_db: bool,
    neural_arch: bool,
) -> Vec<f64> {
    let multipliers = software_quality_multipliers(ide_pro, automl, cloud_basic, enterprise_db, neural_arch);
    multipliers.to_vec()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn money_is_floored_at_zero() {
        assert_eq!(subtract_money(100.0, 30.0), 70.0);
        assert_eq!(subtract_money(10.0, 30.0), 0.0);
        assert!(subtract_money(10.0, 10.0).is_sign_positive());
        assert!(subtract_money(10.0, f64::NAN).is_nan());
    }

    #[test]
    fn rank_index_is_capped() {
        assert_eq!(next_rank_index(3.0, 6.0), 3.0);
        assert_eq!(next_rank_index(7.0, 6.0), 6.0);
        assert!(next_rank_index(f64::NAN, 6.0).is_nan());
    }

    #[test]
    fn multipliers_match_js_sums() {
        let none = software_quality_multipliers(false, false, false, false, false);
        assert_eq!(none, [1.0, 1.0, 1.0, 0.0]);
        let all = software_quality_multipliers(true, true, true, true, true);
        assert_eq!(all[0], 1.0 + 0.05 + 0.10);
        assert_eq!(all[1], 1.0 + 0.03 + 0.05 + 0.08 + 0.05);
        assert_eq!(all[2], 1.0 + 0.03 + 0.02 + 0.08);
        assert_eq!(all[3], 0.0 + 0.10 + 0.05);
    }
}
