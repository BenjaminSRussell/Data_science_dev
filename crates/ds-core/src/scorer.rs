//! Chart quality scoring. Port of the old C++ core's `scorer.cpp`.

use crate::std_random::{Mt19937, entropy_seed};

/// Component weights, in fifths: appropriateness 3/5, clarity 1/5,
/// accuracy 1/5. Integer math so an exact tier boundary can't truncate
/// down a tier (#894).
pub const APPROPRIATENESS_WEIGHT: i64 = 3;
pub const CLARITY_WEIGHT: i64 = 1;
pub const ACCURACY_WEIGHT: i64 = 1;
pub const WEIGHT_TOTAL: i64 = 5;

pub struct Scorer {
    rng: Mt19937,
}

impl Default for Scorer {
    fn default() -> Self {
        Self::new()
    }
}

impl Scorer {
    /// Seeded from platform randomness, like `std::random_device`.
    pub fn new() -> Self {
        Self::with_seed(entropy_seed())
    }

    /// Deterministic variance for tests and replays.
    pub fn with_seed(seed: u32) -> Self {
        Self {
            rng: Mt19937::new(seed),
        }
    }

    fn variance(&mut self, lo: i32, hi: i32) -> i32 {
        self.rng.uniform_int(lo, hi)
    }

    /// Overall chart score (0-100).
    pub fn calculate_chart_score(
        &mut self,
        data_type: &str,
        chart_type: &str,
        has_legend: bool,
        has_title: bool,
        has_grid: bool,
    ) -> i32 {
        let appropriateness = self.score_chart_appropriateness(data_type, chart_type);
        let clarity = self.score_visual_clarity(has_legend, has_title, has_grid);
        let accuracy = self.score_data_accuracy();
        combine_scores(appropriateness, clarity, accuracy)
    }

    pub fn score_chart_appropriateness(&mut self, data_type: &str, chart_type: &str) -> i32 {
        (chart_type_score(data_type, chart_type) + self.variance(-5, 5)).clamp(0, 100)
    }

    /// 50 with nothing, 100 with everything, so a bare chart can drag the
    /// total into 1-star territory (#209).
    pub fn score_visual_clarity(&mut self, has_legend: bool, has_title: bool, has_grid: bool) -> i32 {
        let score =
            50 + if has_legend { 20 } else { 0 } + if has_title { 20 } else { 0 } + if has_grid { 10 } else { 0 };
        (score + self.variance(-3, 3)).clamp(0, 100)
    }

    /// Simulated accuracy check: 60-100.
    pub fn score_data_accuracy(&mut self) -> i32 {
        (80 + self.variance(-20, 20)).clamp(0, 100)
    }
}

/// Weighted, rounded (half up), clamped combination of the three components.
pub fn combine_scores(appropriateness: i32, clarity: i32, accuracy: i32) -> i32 {
    let weighted = i64::from(appropriateness) * APPROPRIATENESS_WEIGHT
        + i64::from(clarity) * CLARITY_WEIGHT
        + i64::from(accuracy) * ACCURACY_WEIGHT;
    let score = if weighted >= 0 {
        (weighted * 2 + WEIGHT_TOTAL) / (2 * WEIGHT_TOTAL)
    } else {
        -((-weighted * 2 + WEIGHT_TOTAL) / (2 * WEIGHT_TOTAL))
    };
    score.clamp(0, 100) as i32
}

/// Raw score to stars (1-5).
pub fn stars_from_score(score: i32) -> i32 {
    match score {
        90.. => 5,
        75.. => 4,
        55.. => 3,
        35.. => 2,
        _ => 1,
    }
}

/// Chart appropriateness matrix; 50 for unknown combinations.
pub fn chart_type_score(data_type: &str, chart_type: &str) -> i32 {
    const CHARTS: [&str; 6] = ["bar", "line", "pie", "scatter", "doughnut", "radar"];
    let row: [i32; 6] = match data_type {
        "quarterly_sales" => [95, 85, 40, 30, 45, 35],
        "monthly_revenue" => [75, 95, 30, 50, 35, 40],
        "product_comparison" => [95, 50, 60, 45, 55, 70],
        "category_breakdown" => [60, 30, 95, 25, 90, 40],
        "trend_analysis" => [50, 95, 20, 70, 25, 30],
        "customer_demographics" => [85, 40, 90, 35, 85, 50],
        "performance_metrics" => [70, 45, 40, 35, 45, 95],
        _ => return 50,
    };
    CHARTS.iter().position(|c| *c == chart_type).map_or(50, |i| row[i])
}

#[cfg(test)]
mod tests {
    //! Ported from test/cpp/scorer_test.cpp.
    use super::*;
    use std::collections::BTreeSet;

    #[test]
    fn stars_boundaries() {
        let cases = [
            (34, 1),
            (35, 2),
            (54, 2),
            (55, 3),
            (74, 3),
            (75, 4),
            (89, 4),
            (90, 5),
            (100, 5),
            (-10, 1),
            (150, 5),
            (0, 1),
        ];
        for (score, stars) in cases {
            assert_eq!(stars_from_score(score), stars, "{score}");
        }
    }

    #[test]
    fn combine_weights_rounding_clamp_894() {
        assert_eq!(combine_scores(100, 100, 100), 100);
        assert_eq!(combine_scores(0, 0, 0), 0);
        assert_eq!(combine_scores(90, 90, 90), 90);
        assert_eq!(combine_scores(100, 70, 80), 90);
        assert_eq!(combine_scores(50, 51, 50), 50);
        assert_eq!(combine_scores(50, 52, 51), 51);
        assert_eq!(combine_scores(0, 0, 2), 0);
        assert_eq!(combine_scores(1, 0, 0), 1);
        assert_eq!(combine_scores(200, 200, 200), 100);
        assert_eq!(combine_scores(-50, -50, -50), 0);
    }

    #[test]
    fn visual_clarity_per_flag_combo() {
        let mut s = Scorer::with_seed(42);
        for mask in 0..8 {
            let (legend, title, grid) = (mask & 1 != 0, mask & 2 != 0, mask & 4 != 0);
            let base = 50 + if legend { 20 } else { 0 } + if title { 20 } else { 0 } + if grid { 10 } else { 0 };
            for _ in 0..200 {
                let v = s.score_visual_clarity(legend, title, grid);
                assert!(v >= (base - 3).max(0));
                assert!(v <= (base + 3).min(100));
            }
        }
    }

    #[test]
    fn data_accuracy_range() {
        let mut s = Scorer::with_seed(7);
        let (mut lo, mut hi) = (1000, -1);
        for _ in 0..2000 {
            let v = s.score_data_accuracy();
            lo = lo.min(v);
            hi = hi.max(v);
        }
        assert!(lo >= 60 && hi <= 100);
        assert!(lo < 65 && hi > 95);
    }

    #[test]
    fn appropriateness_known_pairs_and_default() {
        let mut s = Scorer::with_seed(3);
        for _ in 0..200 {
            assert!((90..=100).contains(&s.score_chart_appropriateness("quarterly_sales", "bar")));
            assert!((15..=25).contains(&s.score_chart_appropriateness("trend_analysis", "pie")));
            assert!((45..=55).contains(&s.score_chart_appropriateness("nope", "bar")));
        }
    }

    #[test]
    fn bad_chart_can_score_1_star_great_one_5_209() {
        let mut s = Scorer::with_seed(11);
        let (mut worst, mut best) = (BTreeSet::new(), BTreeSet::new());
        for _ in 0..3000 {
            worst.insert(stars_from_score(s.calculate_chart_score(
                "trend_analysis",
                "pie",
                false,
                false,
                false,
            )));
            best.insert(stars_from_score(s.calculate_chart_score(
                "quarterly_sales",
                "bar",
                true,
                true,
                true,
            )));
        }
        assert!(worst.contains(&1));
        assert!(*worst.iter().next_back().unwrap() <= 2);
        assert!(best.contains(&5));
        assert!(*best.iter().next().unwrap() >= 4);
        assert_eq!(stars_from_score(combine_scores(15, 47, 60)), 1);
    }

    #[test]
    fn instances_dont_share_rng_state_85() {
        let run = |s: &mut Scorer| (0..50).map(|_| s.score_data_accuracy()).collect::<Vec<_>>();
        let (mut a, mut b, mut c) = (Scorer::with_seed(123), Scorer::with_seed(123), Scorer::with_seed(456));
        let va = run(&mut a);
        assert_eq!(va, run(&mut b));
        assert_ne!(va, run(&mut c));
        let (mut d, mut e) = (Scorer::new(), Scorer::new());
        assert_ne!(run(&mut d), run(&mut e));
    }
}
