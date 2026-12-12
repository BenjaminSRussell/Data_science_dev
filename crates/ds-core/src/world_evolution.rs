//! Weekly world-economy rules (src/js/game/WorldEvolutionSystem.js): the
//! economic climate schedule and one business's weekly health change, with
//! its layoff count. JS draws each Math.random() roll in the same order as the
//! original and applies the results to the world state, events and businesses.

use crate::js_math;

pub const HEALTH_MIN: f64 = 0.0;
pub const HEALTH_MAX: f64 = 100.0;
/// Health below this (and above 0) makes layoffs possible
pub const LAYOFF_HEALTH_THRESHOLD: f64 = 30.0;
/// Share of staff laid off in one event
pub const LAYOFF_FRACTION: f64 = 0.1;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClimateInput {
    pub week: f64,
    /// The week's single Math.random() draw
    pub roll: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClimateOutput {
    /// New climate, or null to keep the current one
    pub climate: Option<&'static str>,
}

/// Economic cycle: recessions on every 20th week, booms on every 15th, and a
/// return to stability on every 10th. Week 0 counts as a multiple of each.
pub fn climate_step(input: &ClimateInput) -> ClimateOutput {
    let week = input.week;
    let climate = if week % 20.0 == 0.0 && input.roll > 0.7 {
        Some("recession")
    } else if week % 15.0 == 0.0 && input.roll > 0.6 {
        Some("boom")
    } else if week % 10.0 == 0.0 {
        Some("stable")
    } else {
        None
    };
    ClimateOutput { climate }
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthInput {
    pub climate: String,
    pub business_type: String,
    pub health: f64,
    pub employees: f64,
    /// The week's single Math.random() draw for the health change
    pub roll: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthOutput {
    /// Health after the change, clamped to 0..=100
    pub health: f64,
    /// Health has reached zero or below (JS still checks `!closed`)
    pub closes: bool,
    /// Layoffs are possible this week (JS draws its own roll for them)
    pub layoff_eligible: bool,
    /// Staff lost if the layoff roll succeeds; 0 when no staff remain
    pub layoffs: f64,
}

pub fn health_step(input: &HealthInput) -> HealthOutput {
    let recession = input.climate == "recession";
    let mut change = 0.0;
    if recession {
        change -= 5.0 + input.roll * 5.0;
    } else if input.climate == "boom" {
        change += 3.0 + input.roll * 3.0;
    } else {
        change += (input.roll - 0.5) * 2.0;
    }

    // Business type vulnerability
    if input.business_type == "startup" && recession {
        change -= 10.0;
    }
    if input.business_type == "retail" && recession {
        change -= 8.0;
    }

    let health = js_math::max(HEALTH_MIN, js_math::min(HEALTH_MAX, input.health + change));
    let layoffs = if input.employees > 0.0 {
        js_math::max(1.0, (input.employees * LAYOFF_FRACTION).floor())
    } else {
        0.0
    };

    HealthOutput {
        health,
        closes: health <= 0.0,
        layoff_eligible: health < LAYOFF_HEALTH_THRESHOLD && health > 0.0,
        layoffs,
    }
}

/// Unemployment rate starts at this base and grows with jobless staff
pub const BASE_UNEMPLOYMENT: f64 = 5.0;
pub const MAX_UNEMPLOYMENT: f64 = 20.0;
/// Jobless staff per point of unemployment (a rough estimate, as in the JS)
pub const JOBLESS_PER_POINT: f64 = 1000.0;
pub const UNEMPLOYMENT_PER_POINT: f64 = 10.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnemploymentBusiness {
    pub employees: f64,
    pub closed: bool,
    pub spawned: bool,
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnemploymentInput {
    pub businesses: Vec<UnemploymentBusiness>,
    /// Staff laid off at businesses that stayed open; missing counts as 0
    pub laid_off: f64,
}

/// Unemployment: staff lost to closures and layoffs, less the jobs at
/// new businesses (#1084), capped at 20%.
pub fn unemployment_rate(input: &UnemploymentInput) -> f64 {
    // Folds from +0.0 in roster order, as the JS reduce did
    let closed_employees = input
        .businesses
        .iter()
        .filter(|b| b.closed)
        .fold(0.0, |sum, b| sum + b.employees);
    let new_jobs = input
        .businesses
        .iter()
        .filter(|b| b.spawned && !b.closed)
        .fold(0.0, |sum, b| sum + b.employees);
    let jobless = js_math::max(0.0, closed_employees + input.laid_off - new_jobs);
    let unemployment = (jobless / JOBLESS_PER_POINT) * UNEMPLOYMENT_PER_POINT;
    js_math::min(MAX_UNEMPLOYMENT, BASE_UNEMPLOYMENT + unemployment)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn health_in(climate: &str, business_type: &str, health: f64, employees: f64, roll: f64) -> HealthInput {
        HealthInput {
            climate: climate.into(),
            business_type: business_type.into(),
            health,
            employees,
            roll,
        }
    }

    #[test]
    fn schedule_recession_on_twentieth_week() {
        assert_eq!(
            climate_step(&ClimateInput { week: 20.0, roll: 0.8 }).climate,
            Some("recession")
        );
        assert_eq!(
            climate_step(&ClimateInput { week: 20.0, roll: 0.5 }).climate,
            Some("stable")
        );
    }

    #[test]
    fn schedule_boom_on_fifteenth_week_and_none_otherwise() {
        assert_eq!(
            climate_step(&ClimateInput { week: 15.0, roll: 0.7 }).climate,
            Some("boom")
        );
        assert_eq!(climate_step(&ClimateInput { week: 7.0, roll: 0.99 }).climate, None);
    }

    #[test]
    fn recession_hits_startups_and_retail_harder() {
        let plain = health_step(&health_in("recession", "tech", 50.0, 0.0, 0.0));
        let startup = health_step(&health_in("recession", "startup", 50.0, 0.0, 0.0));
        assert_eq!(plain.health, 45.0);
        assert_eq!(startup.health, 35.0);
    }

    #[test]
    fn health_clamps_and_closes_at_zero() {
        let out = health_step(&health_in("recession", "startup", 5.0, 10.0, 1.0));
        assert_eq!(out.health, 0.0);
        assert!(out.closes);
        assert!(!out.layoff_eligible);
    }

    #[test]
    fn unemployment_counts_closures_and_layoffs_less_new_jobs_and_caps() {
        let biz = |employees: f64, closed: bool, spawned: bool| UnemploymentBusiness {
            employees,
            closed,
            spawned,
        };
        // 200 closed + 100 laid off - 50 at a new business = 250 jobless -> +2.5
        let out = unemployment_rate(&UnemploymentInput {
            businesses: vec![biz(200.0, true, false), biz(50.0, false, true)],
            laid_off: 100.0,
        });
        assert!((out - 7.5).abs() < 1e-12);
        // Huge losses cap at 20
        let capped = unemployment_rate(&UnemploymentInput {
            businesses: vec![biz(1_000_000.0, true, false)],
            laid_off: 0.0,
        });
        assert_eq!(capped, 20.0);
    }

    #[test]
    fn layoffs_are_at_least_one_when_staff_exist() {
        let out = health_step(&health_in("stable", "tech", 25.0, 5.0, 0.5));
        assert!(out.layoff_eligible);
        assert_eq!(out.layoffs, 1.0);
        assert_eq!(health_step(&health_in("stable", "tech", 25.0, 0.0, 0.5)).layoffs, 0.0);
    }
}
