//! Chart scoring. Mirrors `src/cpp/scorer.{h,cpp}`.

use rand::rngs::SmallRng;
use rand::{Rng, SeedableRng};

/// Component weights, in fifths: appropriateness 3/5, clarity 1/5, accuracy 1/5.
pub const APPROPRIATENESS_WEIGHT: i32 = 3;
pub const CLARITY_WEIGHT: i32 = 1;
pub const ACCURACY_WEIGHT: i32 = 1;
pub const WEIGHT_TOTAL: i32 = 5;

/// Scores a chart. Owns its own RNG so that instances never share or reseed
/// global state. Seeded instances are deterministic (for tests and replays).
#[derive(Debug, Clone)]
pub struct Scorer {
    rng: SmallRng,
}

impl Default for Scorer {
    fn default() -> Self {
        Self {
            rng: SmallRng::from_entropy(),
        }
    }
}

impl Scorer {
    /// Create a scorer seeded from OS entropy.
    pub fn new() -> Self {
        Self::default()
    }

    /// Create a deterministic scorer from a seed.
    pub fn with_seed(seed: u64) -> Self {
        Self {
            rng: SmallRng::seed_from_u64(seed),
        }
    }

    /// Weighted, rounded (half up) and clamped combination of the three components.
    pub fn combine_scores(appropriateness: i32, clarity: i32, accuracy: i32) -> i32 {
        let weighted = appropriateness * APPROPRIATENESS_WEIGHT
            + clarity * CLARITY_WEIGHT
            + accuracy * ACCURACY_WEIGHT;
        // Integer round-half-up. Works for negative input too (rounds away from zero at .5).
        let score = if weighted >= 0 {
            (weighted * 2 + WEIGHT_TOTAL) / (2 * WEIGHT_TOTAL)
        } else {
            -((-weighted * 2 + WEIGHT_TOTAL) / (2 * WEIGHT_TOTAL))
        };
        score.clamp(0, 100)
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
        Self::combine_scores(appropriateness, clarity, accuracy)
    }

    /// Convert a raw score to stars (1-5).
    pub fn stars_from_score(score: i32) -> i32 {
        match score {
            s if s >= 90 => 5,
            s if s >= 75 => 4,
            s if s >= 55 => 3,
            s if s >= 35 => 2,
            _ => 1,
        }
    }

    /// Chart type fit for a data type, with +/-5 jitter, clamped to 0-100.
    pub fn score_chart_appropriateness(&mut self, data_type: &str, chart_type: &str) -> i32 {
        let base = Self::chart_type_score(data_type, chart_type);
        (base + self.variance(-5, 5)).clamp(0, 100)
    }

    /// 50 with nothing, +20 legend, +20 title, +10 grid, with +/-3 jitter.
    pub fn score_visual_clarity(
        &mut self,
        has_legend: bool,
        has_title: bool,
        has_grid: bool,
    ) -> i32 {
        let mut score = 50;
        if has_legend {
            score += 20;
        }
        if has_title {
            score += 20;
        }
        if has_grid {
            score += 10;
        }
        (score + self.variance(-3, 3)).clamp(0, 100)
    }

    /// Simulated accuracy check: 60-100.
    pub fn score_data_accuracy(&mut self) -> i32 {
        (80 + self.variance(-20, 20)).clamp(0, 100)
    }

    fn variance(&mut self, lo: i32, hi: i32) -> i32 {
        self.rng.gen_range(lo..=hi)
    }

    /// Lookup in the appropriateness matrix. Unknown pairs score 50.
    pub fn chart_type_score(data_type: &str, chart_type: &str) -> i32 {
        let row: &[(&str, i32)] = match data_type {
            "quarterly_sales" => &[
                ("bar", 95),
                ("line", 85),
                ("pie", 40),
                ("scatter", 30),
                ("doughnut", 45),
                ("radar", 35),
            ],
            "monthly_revenue" => &[
                ("bar", 75),
                ("line", 95),
                ("pie", 30),
                ("scatter", 50),
                ("doughnut", 35),
                ("radar", 40),
            ],
            "product_comparison" => &[
                ("bar", 95),
                ("line", 50),
                ("pie", 60),
                ("scatter", 45),
                ("doughnut", 55),
                ("radar", 70),
            ],
            "category_breakdown" => &[
                ("bar", 60),
                ("line", 30),
                ("pie", 95),
                ("scatter", 25),
                ("doughnut", 90),
                ("radar", 40),
            ],
            "trend_analysis" => &[
                ("bar", 50),
                ("line", 95),
                ("pie", 20),
                ("scatter", 70),
                ("doughnut", 25),
                ("radar", 30),
            ],
            "customer_demographics" => &[
                ("bar", 85),
                ("line", 40),
                ("pie", 90),
                ("scatter", 35),
                ("doughnut", 85),
                ("radar", 50),
            ],
            "performance_metrics" => &[
                ("bar", 70),
                ("line", 45),
                ("pie", 40),
                ("scatter", 35),
                ("doughnut", 45),
                ("radar", 95),
            ],
            _ => return 50,
        };
        row.iter()
            .find(|(chart, _)| *chart == chart_type)
            .map(|(_, score)| *score)
            .unwrap_or(50)
    }
}

#[cfg(test)]
mod tests {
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
            assert_eq!(Scorer::stars_from_score(score), stars, "score {score}");
        }
    }

    #[test]
    fn combine_weights_rounding_and_clamp() {
        assert_eq!(Scorer::combine_scores(100, 100, 100), 100);
        assert_eq!(Scorer::combine_scores(0, 0, 0), 0);
        // exact 90 must not truncate to 89
        assert_eq!(Scorer::combine_scores(90, 90, 90), 90);
        assert_eq!(Scorer::combine_scores(100, 70, 80), 90);
        // 3*50+51+50 = 251 -> 50.2 -> 50; 3*50+52+51 = 253 -> 50.6 -> 51
        assert_eq!(Scorer::combine_scores(50, 51, 50), 50);
        assert_eq!(Scorer::combine_scores(50, 52, 51), 51);
        // half rounds up: 2 -> 0.4 -> 0; 3 -> 0.6 -> 1
        assert_eq!(Scorer::combine_scores(0, 0, 2), 0);
        assert_eq!(Scorer::combine_scores(1, 0, 0), 1);
        assert_eq!(Scorer::combine_scores(200, 200, 200), 100);
        assert_eq!(Scorer::combine_scores(-50, -50, -50), 0);
    }

    #[test]
    fn clarity_stays_within_three_of_base_for_every_flag_combo() {
        let mut s = Scorer::with_seed(42);
        for mask in 0..8u8 {
            let legend = mask & 1 != 0;
            let title = mask & 2 != 0;
            let grid = mask & 4 != 0;
            let base = 50
                + if legend { 20 } else { 0 }
                + if title { 20 } else { 0 }
                + if grid { 10 } else { 0 };
            for _ in 0..200 {
                let v = s.score_visual_clarity(legend, title, grid);
                assert!(
                    v >= (base - 3).max(0) && v <= (base + 3).min(100),
                    "mask {mask} v {v}"
                );
            }
        }
    }

    #[test]
    fn accuracy_range_is_60_to_100_and_both_ends_reachable() {
        let mut s = Scorer::with_seed(7);
        let (mut lo, mut hi) = (i32::MAX, i32::MIN);
        for _ in 0..2000 {
            let v = s.score_data_accuracy();
            lo = lo.min(v);
            hi = hi.max(v);
        }
        assert!(lo >= 60);
        assert!(hi <= 100);
        assert!(lo < 65);
        assert!(hi > 95);
    }

    #[test]
    fn appropriateness_known_pairs_and_default() {
        let mut s = Scorer::with_seed(3);
        for _ in 0..200 {
            let good = s.score_chart_appropriateness("quarterly_sales", "bar");
            assert!((90..=100).contains(&good));
            let bad = s.score_chart_appropriateness("trend_analysis", "pie");
            assert!((15..=25).contains(&bad));
            let unknown = s.score_chart_appropriateness("nope", "bar");
            assert!((45..=55).contains(&unknown));
        }
    }

    #[test]
    fn bad_chart_can_hit_one_star_and_great_one_five() {
        let mut s = Scorer::with_seed(11);
        let mut worst = BTreeSet::new();
        let mut best = BTreeSet::new();
        for _ in 0..3000 {
            let w = s.calculate_chart_score("trend_analysis", "pie", false, false, false);
            worst.insert(Scorer::stars_from_score(w));
            let b = s.calculate_chart_score("quarterly_sales", "bar", true, true, true);
            best.insert(Scorer::stars_from_score(b));
        }
        assert_eq!(worst.iter().next(), Some(&1));
        assert!(*worst.iter().next_back().unwrap() <= 2);
        assert_eq!(best.iter().next_back(), Some(&5));
        assert!(*best.iter().next().unwrap() >= 4);
        // floor of the formula: worst components 15 / 47 / 60
        assert_eq!(
            Scorer::stars_from_score(Scorer::combine_scores(15, 47, 60)),
            1
        );
    }

    #[test]
    fn seeded_scorers_are_deterministic_and_independent() {
        let mut a = Scorer::with_seed(123);
        let mut b = Scorer::with_seed(123);
        let mut c = Scorer::with_seed(456);
        let va: Vec<i32> = (0..50).map(|_| a.score_data_accuracy()).collect();
        let vb: Vec<i32> = (0..50).map(|_| b.score_data_accuracy()).collect();
        let vc: Vec<i32> = (0..50).map(|_| c.score_data_accuracy()).collect();
        assert_eq!(va, vb);
        assert_ne!(va, vc);
    }

    #[test]
    fn entropy_seeded_scorers_differ() {
        let mut d = Scorer::new();
        let mut e = Scorer::new();
        let vd: Vec<i32> = (0..50).map(|_| d.score_data_accuracy()).collect();
        let ve: Vec<i32> = (0..50).map(|_| e.score_data_accuracy()).collect();
        assert_ne!(vd, ve);
    }
}
