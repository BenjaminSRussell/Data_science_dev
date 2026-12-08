//! Chart grading, rewards, tax and living costs.
//! Port of the rules in `src/js/game/EconomySystem.js`.
//!
//! The JS shell reads the loosely-typed task / chart / game-state objects
//! (JS truthiness, `Array.prototype.includes`) into the plain facts these
//! functions take, supplies `Math.random` and `Date.now`, and applies the
//! results to the game state. `rand` must return numbers in `[0, 1)` and is
//! called in the same order as the original.

use crate::js_math;

pub const PERK_TIME_BONUS_SECONDS: f64 = 30.0;
pub const TOP_TIER_DIFFICULTY: f64 = 8.0;
pub const PROPORTION_CHARTS: [&str; 3] = ["pie", "doughnut", "polarArea"];
pub const TITLE_STOPWORDS: [&str; 10] = [
    "analysis", "model", "system", "data", "with", "from", "using", "based", "report", "chart",
];
pub const PERK_BOSS_FAVOR: f64 = 0.9;
pub const PERK_MONEY_MULTIPLIER: f64 = 1.15;
pub const PERK_REP_MULTIPLIER: f64 = 1.2;
pub const PERK_DISCOUNT: f64 = 0.9;
pub const RANK_TIME_BONUS_SECONDS: f64 = 15.0;
pub const RANK_BOSS_TOLERANCE: f64 = 0.95;
pub const RANK_PREMIUM_CLIENTS: f64 = 1.1;
pub const BOSS_LIKED_CHART_BONUS: f64 = 8.0;
pub const BOSS_DISLIKED_CHART_PENALTY: f64 = 12.0;
pub const BOSS_CREATIVE_STYLE_BONUS: f64 = 5.0;

/// Pay per star rating (`STAR_MULTIPLIERS[stars] || 1.0`).
pub fn star_multiplier(stars: f64) -> f64 {
    match stars {
        1.0 => 0.2,
        2.0 => 0.4,
        3.0 => 0.7,
        5.0 => 1.3,
        _ => 1.0,
    }
}

/// The 4-star pay and the 5-star pay shown before a task (#965).
pub fn reward_range(potential_reward: f64) -> (f64, f64) {
    let base = js_math::round(potential_reward);
    (base, js_math::round(base * star_multiplier(5.0)))
}

/// Seconds the player has for a task; 0 means untimed (#1310, #2011).
pub fn effective_time_limit(base: f64, time_perk: bool, rank_time_perk: bool, speed_bonus: f64) -> f64 {
    if base <= 0.0 {
        return 0.0;
    }
    let mut limit = base;
    if time_perk {
        limit += PERK_TIME_BONUS_SECONDS;
    }
    if rank_time_perk {
        limit += RANK_TIME_BONUS_SECONDS;
    }
    js_math::round(limit * (1.0 + js_math::max(0.0, speed_bonus)))
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Weights {
    pub chart_appropriateness: f64,
    pub visual_clarity: f64,
    pub data_accuracy: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Taste {
    pub appropriateness_delta: f64,
    pub clarity_delta: f64,
    pub weights: Weights,
    /// "liked", "disliked" or none.
    pub preference: Option<&'static str>,
}

/// How a boss's preferences colour the grade (#1854, #2226). `styled` is a
/// non-default palette or data labels on.
pub fn boss_taste(liked: bool, disliked: bool, styled: bool, values_creativity: bool, values_clarity: bool) -> Taste {
    let mut appropriateness_delta = 0.0;
    if liked {
        appropriateness_delta += BOSS_LIKED_CHART_BONUS;
    }
    if disliked {
        appropriateness_delta -= BOSS_DISLIKED_CHART_PENALTY;
    }
    let clarity_delta = if values_creativity && styled {
        BOSS_CREATIVE_STYLE_BONUS
    } else {
        0.0
    };
    let weights = if values_clarity {
        Weights {
            chart_appropriateness: 0.35,
            visual_clarity: 0.4,
            data_accuracy: 0.25,
        }
    } else {
        Weights {
            chart_appropriateness: 0.4,
            visual_clarity: 0.3,
            data_accuracy: 0.3,
        }
    };
    let preference = if liked {
        Some("liked")
    } else if disliked {
        Some("disliked")
    } else {
        None
    };
    Taste {
        appropriateness_delta,
        clarity_delta,
        weights,
        preference,
    }
}

/// Chart-type appropriateness by data type; unknown pairs give `None`.
pub fn appropriateness_matrix(data_type: &str, chart: &str) -> Option<f64> {
    const CHARTS: [&str; 6] = ["bar", "line", "pie", "scatter", "doughnut", "radar"];
    let row: [f64; 6] = match data_type {
        "quarterly_sales" => [95.0, 85.0, 40.0, 30.0, 45.0, 35.0],
        "monthly_revenue" => [75.0, 95.0, 30.0, 50.0, 35.0, 40.0],
        "product_comparison" => [95.0, 50.0, 60.0, 45.0, 55.0, 70.0],
        "category_breakdown" => [60.0, 30.0, 95.0, 25.0, 90.0, 40.0],
        "trend_analysis" => [50.0, 95.0, 20.0, 70.0, 25.0, 30.0],
        "customer_demographics" => [85.0, 40.0, 90.0, 35.0, 85.0, 50.0],
        "performance_metrics" => [70.0, 45.0, 40.0, 35.0, 45.0, 95.0],
        "default" => [70.0, 70.0, 60.0, 50.0, 55.0, 50.0],
        _ => return None,
    };
    CHARTS.iter().position(|c| *c == chart).map(|i| row[i])
}

/// How appropriate the chart type is for the data (one `rand` draw).
pub fn chart_appropriateness(
    is_optimal: bool,
    is_acceptable: bool,
    data_type: &str,
    selected: &str,
    rand: &mut impl FnMut() -> f64,
) -> f64 {
    if is_optimal {
        return 90.0 + rand() * 10.0;
    }
    if is_acceptable {
        return 60.0 + rand() * 20.0;
    }
    let score = appropriateness_matrix(data_type, selected).unwrap_or(40.0);
    score + (rand() * 10.0 - 5.0)
}

/// Visual clarity: base 55 so a bare chart scores lower (#957) (one draw).
pub fn visual_clarity(
    show_legend: bool,
    show_grid: bool,
    show_data_labels: bool,
    has_title: bool,
    rand: &mut impl FnMut() -> f64,
) -> f64 {
    let mut score = 55.0;
    if show_legend {
        score += 12.0;
    }
    if show_grid {
        score += 8.0;
    }
    if show_data_labels {
        score += 5.0;
    }
    if has_title {
        score += 15.0;
    }
    score += rand() * 5.0 - 2.5;
    js_math::min(100.0, js_math::max(0.0, score))
}

/// `String.prototype.trim`: JS WhiteSpace and LineTerminator characters.
pub fn js_trim(s: &str) -> &str {
    fn is_js_space(c: char) -> bool {
        matches!(
            c,
            '\t' | '\n' | '\u{0b}' | '\u{0c}' | '\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'
                ..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}'
        )
    }
    s.trim_matches(is_js_space)
}

/// Words as `String(text).toLowerCase().match(/[a-z0-9]+/g)`.
fn words(text: &str) -> Vec<String> {
    let lower = text.to_lowercase();
    lower
        .split(|c: char| !(c.is_ascii_lowercase() || c.is_ascii_digit()))
        .filter(|w| !w.is_empty())
        .map(String::from)
        .collect()
}

/// True when the title shares a meaningful word with the task name/subdomain.
pub fn title_names_subject(title: &str, task_name: &str, subdomain: &str) -> bool {
    let subject: Vec<String> = words(task_name)
        .into_iter()
        .chain(words(subdomain))
        .filter(|w| w.len() >= 4 && !TITLE_STOPWORDS.contains(&w.as_str()))
        .collect();
    words(title).iter().any(|w| subject.contains(w))
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct TopTier {
    pub score: f64,
    pub chart_type: f64,
    pub reading_aid: f64,
    pub title: f64,
    pub legend: f64,
}

/// Deterministic rubric for top-tier tasks (#264). `chart_type` is the
/// chart's type when it is a string; `title` is the raw title string.
#[allow(clippy::too_many_arguments)]
pub fn top_tier_accuracy(
    chart_type: &str,
    is_optimal: bool,
    is_acceptable: bool,
    show_data_labels: bool,
    show_grid: bool,
    show_legend: bool,
    title: &str,
    task_name: &str,
    subdomain: &str,
) -> TopTier {
    let type_score = if is_optimal {
        40.0
    } else if is_acceptable {
        25.0
    } else {
        5.0
    };
    let proportional = PROPORTION_CHARTS.contains(&chart_type);
    let aid_on = if proportional { show_data_labels } else { show_grid };
    let reading_aid = if aid_on { 20.0 } else { 5.0 };
    let title = js_trim(title);
    let title_score = if title.is_empty() {
        0.0
    } else if title_names_subject(title, task_name, subdomain) {
        25.0
    } else {
        10.0
    };
    let legend_needed = proportional || chart_type == "radar";
    let legend = if !legend_needed || show_legend { 15.0 } else { 0.0 };
    let score = type_score + reading_aid + title_score + legend;
    TopTier {
        score: js_math::max(0.0, js_math::min(100.0, score)),
        chart_type: type_score,
        reading_aid,
        title: title_score,
        legend,
    }
}

/// What the chart config wires up, for lower-tier accuracy (#25).
#[derive(Debug, Clone, Copy, Default)]
pub struct Wiring {
    pub has_type: bool,
    pub has_x: bool,
    pub has_y: bool,
    pub has_datasets: bool,
    pub has_data: bool,
    pub type_matches: bool,
    pub x_matches: bool,
    pub y_matches: bool,
}

/// Lower-tier data accuracy: wiring points plus a small jitter (one draw).
pub fn wiring_accuracy(w: Wiring, rand: &mut impl FnMut() -> f64) -> f64 {
    let mut score = 70.0;
    for (on, points) in [
        (w.has_type, 8.0),
        (w.has_x, 6.0),
        (w.has_y, 6.0),
        (w.has_datasets, 5.0),
        (w.has_data, 5.0),
        (w.type_matches, 10.0),
        (w.x_matches, 5.0),
        (w.y_matches, 5.0),
    ] {
        if on {
            score += points;
        }
    }
    score += rand() * 4.0 - 2.0;
    js_math::min(100.0, js_math::max(40.0, js_math::round(score)))
}

/// Raw score (0-100) to stars (1-5).
pub fn score_to_stars(raw: f64) -> f64 {
    if raw >= 90.0 {
        5.0
    } else if raw >= 75.0 {
        4.0
    } else if raw >= 55.0 {
        3.0
    } else if raw >= 40.0 {
        2.0
    } else {
        1.0
    }
}

/// Inputs to a task's money reward.
#[derive(Debug, Clone, Copy)]
pub struct Pay {
    /// `Number(task.potentialReward) || 0`.
    pub base: f64,
    pub stars: f64,
    pub time_limit: f64,
    /// Seconds since the task started, when it is timed and has a start time.
    pub elapsed: Option<f64>,
    pub max_bonus_rank: bool,
    pub bonus_perk: bool,
    pub premium_rank: bool,
    /// Charisma `clientPay` bonus in percent (#1721, #2267); NaN when absent.
    pub client_pay: f64,
}

pub fn money_reward(p: Pay) -> f64 {
    let mut time_bonus = 1.0;
    if let Some(elapsed) = p.elapsed {
        // 1.2x in half the limit or less; "Maximum bonuses": any on-time finish (#954)
        let window = if p.max_bonus_rank {
            p.time_limit
        } else {
            p.time_limit / 2.0
        };
        time_bonus = if elapsed < window { 1.2 } else { 1.0 };
    }
    let perk = if p.bonus_perk { PERK_MONEY_MULTIPLIER } else { 1.0 };
    let premium = if p.premium_rank { RANK_PREMIUM_CLIENTS } else { 1.0 };
    let stat = if p.client_pay.is_finite() {
        1.0 + p.client_pay / 100.0
    } else {
        1.0
    };
    js_math::round(p.base * star_multiplier(p.stars) * time_bonus * perk * premium * stat)
}

/// Reputation for a star rating (`|| 10` for unknown ratings); +20% with
/// the Networking perk.
pub fn rep_reward(stars: f64, rep_boost: bool) -> f64 {
    let base = match stars {
        1.0 => 2.0,
        2.0 => 5.0,
        3.0 => 10.0,
        4.0 => 18.0,
        5.0 => 30.0,
        _ => 10.0,
    };
    if rep_boost {
        js_math::round(base * PERK_REP_MULTIPLIER)
    } else {
        base
    }
}

/// The whole grade for a submitted chart.
#[derive(Debug, Clone, PartialEq)]
pub struct Grade {
    pub chart_appropriateness: f64,
    pub visual_clarity: f64,
    pub data_accuracy: f64,
    pub raw_score: f64,
    pub stars: f64,
}

/// Software multipliers, boss taste and strictness applied to the three
/// components (already scored), then weighted and turned into stars.
#[allow(clippy::too_many_arguments)]
pub fn grade(
    appropriateness: f64,
    clarity: f64,
    accuracy: f64,
    software: Weights,
    taste: &Taste,
    strictness: f64,
    boss_favor_perk: bool,
    boss_tolerance_rank: bool,
) -> Grade {
    let mut a = js_math::min(100.0, appropriateness * software.chart_appropriateness);
    let mut c = js_math::min(100.0, clarity * software.visual_clarity);
    let d = js_math::min(100.0, accuracy * software.data_accuracy);
    a = js_math::max(0.0, js_math::min(100.0, a + taste.appropriateness_delta));
    c = js_math::max(0.0, js_math::min(100.0, c + taste.clarity_delta));

    // Higher strictness is a harsher grade (#1990): 1.3 -> 0.85, 0.8 -> 1.10
    let mut strict = if strictness > 0.0 { strictness } else { 1.0 };
    if boss_favor_perk {
        strict *= PERK_BOSS_FAVOR;
    }
    if boss_tolerance_rank {
        strict *= RANK_BOSS_TOLERANCE;
    }
    let boss_modifier = 1.0 - (strict - 1.0) * 0.5;
    let w = taste.weights;
    let raw = (a * w.chart_appropriateness + c * w.visual_clarity + d * w.data_accuracy) * boss_modifier;
    Grade {
        chart_appropriateness: a,
        visual_clarity: c,
        data_accuracy: d,
        raw_score: raw,
        stars: score_to_stars(raw),
    }
}

/// Weekly income tax, progressive brackets.
pub fn calculate_tax(income: f64) -> f64 {
    if income <= 0.0 {
        return 0.0;
    }
    let mut income = income;
    let mut tax = 0.0;
    if income > 1923.0 {
        tax += (income - 1923.0) * 0.30;
        income = 1923.0;
    }
    if income > 962.0 {
        tax += (income - 962.0) * 0.20;
        income = 962.0;
    }
    if income > 192.0 {
        tax += (income - 192.0) * 0.10;
    }
    tax.floor()
}

/// A vehicle's catalog entry, for transport costs.
#[derive(Debug, Clone, Copy)]
pub struct Vehicle {
    /// `vehicle.monthlyUpkeep || 0`.
    pub monthly_upkeep: f64,
    pub is_monthly: bool,
    /// `Number(vehicle.travelSpeed)`.
    pub travel_speed: f64,
}

/// Daily transport: transit passes cost upkeep only, cars add fuel (#1700).
pub fn transportation_cost(v: Vehicle, rand: &mut impl FnMut() -> f64) -> f64 {
    let daily_upkeep = v.monthly_upkeep / 30.0;
    if v.is_monthly {
        return js_math::max(1.0, js_math::round(daily_upkeep));
    }
    let fuel = v.travel_speed * (1.0 + (rand() * 3.0).floor());
    js_math::round(daily_upkeep + fuel)
}

/// Daily food and utilities (two draws: food, then utilities).
pub fn daily_living(at_home: bool, rand: &mut impl FnMut() -> f64) -> f64 {
    let food_base = if at_home { 15.0 } else { 25.0 };
    let food = food_base + (rand() * (food_base * 2.0)).floor();
    let utilities = 5.0 + (rand() * 10.0).floor();
    food + utilities
}

/// The day's whole living cost, in whole dollars.
pub fn daily_total(living: f64, transport: f64) -> f64 {
    (living + transport).floor()
}

/// Shop price with the Coupon Clipper discount (#1988, #1309).
pub fn discounted_price(price: f64) -> f64 {
    js_math::round(price * PERK_DISCOUNT)
}

/// A rank's salary multiplier: positive finite, else 1 (#1314).
pub fn salary_multiplier_for(m: f64) -> f64 {
    if m.is_finite() && m > 0.0 { m } else { 1.0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn taste_and_grade() {
        let t = boss_taste(true, false, true, true, true);
        assert_eq!(
            (t.appropriateness_delta, t.clarity_delta, t.preference),
            (8.0, 5.0, Some("liked"))
        );
        let g = grade(
            95.0,
            90.0,
            80.0,
            Weights {
                chart_appropriateness: 1.0,
                visual_clarity: 1.0,
                data_accuracy: 1.0,
            },
            &t,
            1.0,
            false,
            false,
        );
        assert_eq!(g.chart_appropriateness, 100.0);
        assert_eq!(g.stars, 5.0);
    }

    #[test]
    fn tax_brackets() {
        assert_eq!(calculate_tax(0.0), 0.0);
        assert_eq!(calculate_tax(192.0), 0.0);
        assert_eq!(calculate_tax(962.0), 77.0);
        assert_eq!(calculate_tax(2000.0), 77.0 + 192.0 + 23.0);
    }

    #[test]
    fn top_tier_rubric() {
        let t = top_tier_accuracy(
            "pie",
            true,
            false,
            true,
            false,
            true,
            " Churn by region ",
            "Customer churn",
            "",
        );
        assert_eq!(
            (t.chart_type, t.reading_aid, t.title, t.legend, t.score),
            (40.0, 20.0, 25.0, 15.0, 100.0)
        );
        assert!(!title_names_subject("Data analysis", "data analysis", ""));
    }

    #[test]
    fn money_and_rep() {
        let p = Pay {
            base: 100.0,
            stars: 5.0,
            time_limit: 300.0,
            elapsed: Some(100.0),
            max_bonus_rank: false,
            bonus_perk: true,
            premium_rank: false,
            client_pay: f64::NAN,
        };
        assert_eq!(money_reward(p), js_math::round(100.0 * 1.3 * 1.2 * 1.15));
        assert_eq!(rep_reward(4.0, true), 22.0);
        assert_eq!(rep_reward(0.0, false), 10.0);
    }

    #[test]
    fn js_trim_matches_js() {
        assert_eq!(js_trim("\u{feff} a \u{3000}"), "a");
        assert_eq!(js_trim("\u{85}a"), "\u{85}a");
    }
}
