//! Equipped-hardware totals (src/js/game/HardwareSystems.js, getTotalStats).
//! JS looks up each equipped part and passes its raw stat fields; this module
//! sums them, applies the cooling/thermal rules and the overheat penalty.
//! Missing or NaN fields count as 0, as the JS `x || 0` did.

use crate::js_math;

pub const THERMAL_BASE_WATTS: f64 = 50.0;
pub const THERMAL_WATTS_PER_COOLING: f64 = 30.0;
pub const OVERHEAT_PRODUCTIVITY_PENALTY: f64 = 0.2;
/// Productivity never drops below this, as `Math.max(0.1, …)`
pub const MIN_PRODUCTIVITY: f64 = 0.1;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PartStats {
    pub cooling: Option<f64>,
    pub noise: Option<f64>,
    pub noise_dampening: Option<f64>,
    pub aesthetics: Option<f64>,
    /// Cooler style counts toward aesthetics (#1330)
    pub style: Option<f64>,
    pub compute: Option<f64>,
    pub vram: Option<f64>,
    pub airflow: Option<f64>,
    pub power_draw: Option<f64>,
    pub resolution: Option<f64>,
    pub refresh_rate: Option<f64>,
    /// Raw `productivity` field; only finite values add to the multiplier
    pub productivity: Option<f64>,
    /// Stock part's productivity for this category (1.0 when it has none)
    pub stock_productivity: f64,
    /// Reliability factor; falsy values (0, NaN, missing) are skipped
    pub reliability: Option<f64>,
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TotalsInput {
    pub parts: Vec<PartStats>,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Totals {
    pub cooling: f64,
    pub noise: f64,
    pub noise_dampening: f64,
    pub aesthetics: f64,
    pub compute: f64,
    pub vram: f64,
    pub airflow: f64,
    pub power_draw: f64,
    pub resolution: f64,
    pub refresh_rate: f64,
    pub productivity: f64,
    pub reliability: f64,
    pub effective_noise: f64,
    pub thermal_budget: f64,
    pub overheating: bool,
}

/// `x || 0` for a numeric field: missing and NaN become 0
fn or_zero(v: Option<f64>) -> f64 {
    js_math::or_zero(v.unwrap_or(0.0))
}

pub fn totals(input: &TotalsInput) -> Totals {
    let mut t = Totals {
        cooling: 0.0,
        noise: 0.0,
        noise_dampening: 0.0,
        aesthetics: 0.0,
        compute: 0.0,
        vram: 0.0,
        airflow: 0.0,
        power_draw: 0.0,
        resolution: 0.0,
        refresh_rate: 0.0,
        productivity: 1.0,
        reliability: 1.0,
        effective_noise: 0.0,
        thermal_budget: 0.0,
        overheating: false,
    };

    for p in &input.parts {
        t.cooling += or_zero(p.cooling);
        t.noise += or_zero(p.noise);
        t.noise_dampening += or_zero(p.noise_dampening);
        t.aesthetics += or_zero(p.aesthetics) + or_zero(p.style);
        t.compute += or_zero(p.compute);
        t.vram += or_zero(p.vram);
        t.airflow += or_zero(p.airflow);
        t.power_draw += or_zero(p.power_draw);
        t.resolution = js_math::max(t.resolution, or_zero(p.resolution));
        t.refresh_rate = js_math::max(t.refresh_rate, or_zero(p.refresh_rate));
        if let Some(pr) = p.productivity.filter(|pr| pr.is_finite()) {
            t.productivity += pr - p.stock_productivity;
        }
        let rel = or_zero(p.reliability);
        if rel != 0.0 {
            t.reliability *= rel;
        }
    }

    // What you actually hear: fan noise minus the case's dampening
    t.effective_noise = js_math::max(0.0, t.noise - t.noise_dampening);
    // CPU power draw against what the cooling can carry
    t.thermal_budget = THERMAL_BASE_WATTS + t.cooling * THERMAL_WATTS_PER_COOLING;
    t.overheating = t.power_draw > t.thermal_budget;
    if t.overheating {
        t.productivity *= 1.0 - OVERHEAT_PRODUCTIVITY_PENALTY;
    }
    t.productivity = js_math::max(MIN_PRODUCTIVITY, t.productivity);
    t
}

#[cfg(test)]
mod tests {
    use super::*;

    fn part() -> PartStats {
        PartStats {
            stock_productivity: 1.0,
            ..Default::default()
        }
    }

    #[test]
    fn empty_rig_is_stock_baseline() {
        let t = totals(&TotalsInput::default());
        assert_eq!(t.productivity, 1.0);
        assert_eq!(t.reliability, 1.0);
        assert_eq!(t.thermal_budget, THERMAL_BASE_WATTS);
        assert!(!t.overheating);
    }

    #[test]
    fn overheating_applies_penalty() {
        let mut p = part();
        p.power_draw = Some(200.0);
        let t = totals(&TotalsInput { parts: vec![p] });
        assert!(t.overheating);
        assert!((t.productivity - 0.8).abs() < 1e-12);
    }

    #[test]
    fn style_counts_toward_aesthetics() {
        let mut p = part();
        p.aesthetics = Some(3.0);
        p.style = Some(5.0);
        let t = totals(&TotalsInput { parts: vec![p] });
        assert_eq!(t.aesthetics, 8.0);
    }

    #[test]
    fn non_finite_productivity_is_ignored() {
        let mut p = part();
        p.productivity = Some(f64::NAN);
        let t = totals(&TotalsInput { parts: vec![p] });
        assert_eq!(t.productivity, 1.0);
    }

    #[test]
    fn zero_reliability_is_skipped() {
        let mut p = part();
        p.reliability = Some(0.0);
        let t = totals(&TotalsInput { parts: vec![p] });
        assert_eq!(t.reliability, 1.0);
    }
}
