//! Onboarding rules from src/js/game/IntroSystem.js: the starter job's weekly
//! pay (#1071) and the intro video's volume clamp (#867). JS keeps the job
//! catalog, the coercion of the job's salary and of `0.5 + rand()`, the
//! `id === 'freelance'` test, the hire guard and all DOM, video and timers.

use crate::js_math;

/// Weekly pay for a starter job. `base` is the JS-coerced salary
/// (`Math.max(0, Number(salary) || 0)`), `factor` the JS-coerced
/// `0.5 + rand()`. A zero base pays 0; freelance pays `Math.round(base * factor)`
/// (50% to 150% of base for a real roll); any other job pays its base.
pub fn weekly_pay(base: f64, freelance: bool, factor: f64) -> f64 {
    // JS `if (!base) return 0`: 0, -0 and NaN are falsy
    if base == 0.0 || base.is_nan() {
        return 0.0;
    }
    if freelance {
        js_math::round(base * factor)
    } else {
        base
    }
}

/// Intro video volume from a finite sound volume: `Math.max(0, Math.min(1, vol))`.
pub fn video_volume(vol: f64) -> f64 {
    js_math::max(0.0, js_math::min(1.0, vol))
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = introWeeklyPay)]
pub fn intro_weekly_pay(base: f64, freelance: bool, factor: f64) -> f64 {
    weekly_pay(base, freelance, factor)
}

#[wasm_bindgen(js_name = introVideoVolume)]
pub fn intro_video_volume(vol: f64) -> f64 {
    video_volume(vol)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn salaried_job_pays_base() {
        assert_eq!(weekly_pay(600.0, false, 0.0), 600.0);
        assert_eq!(weekly_pay(f64::INFINITY, false, 0.0), f64::INFINITY);
    }

    #[test]
    fn freelance_swings_with_roll() {
        assert_eq!(weekly_pay(300.0, true, 0.5), 150.0);
        assert_eq!(weekly_pay(300.0, true, 1.499), 450.0);
        assert_eq!(weekly_pay(3.0, true, 0.5), 2.0); // 1.5 rounds up
        assert!(weekly_pay(300.0, true, f64::NAN).is_nan());
    }

    #[test]
    fn zero_or_nan_base_pays_zero() {
        assert_eq!(weekly_pay(0.0, true, 1.0), 0.0);
        assert!(weekly_pay(-0.0, false, 1.0).is_sign_positive());
        assert_eq!(weekly_pay(f64::NAN, false, 1.0), 0.0);
    }

    #[test]
    fn volume_clamps_to_unit_range() {
        assert_eq!(video_volume(0.3), 0.3);
        assert_eq!(video_volume(1.7), 1.0);
        assert_eq!(video_volume(-2.0), 0.0);
        assert!(video_volume(-0.0).is_sign_positive());
    }
}
