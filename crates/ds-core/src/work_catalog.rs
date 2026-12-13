//! Work reward rules (src/js/game/work/jobCatalogLink.js). reputationForTask uses an explicit
//! reputation reward when it is a finite non-negative number, otherwise 5 per difficulty point
//! with a floor of 1 (a missing difficulty counts as 1). splitExperience rounds the pool half up
//! (JS Math.round), gives each skill an equal floor share, and gives the remainder one point each
//! to the earliest skills. JS keeps the catalog tables, the skill-to-stat map and the coercions.

/// Reputation at full quality. `explicit` is NaN when the task had no finite reward; a finite
/// non-negative explicit reward wins outright.
pub fn reputation_for_task(explicit: f64, difficulty: f64) -> f64 {
    if explicit.is_finite() && explicit >= 0.0 {
        return explicit;
    }
    let d = if difficulty == 0.0 || difficulty.is_nan() {
        1.0
    } else {
        difficulty
    };
    let scaled = d * 5.0;
    if scaled.is_nan() { scaled } else { scaled.max(1.0) }
}

/// The experience pool as the JS split sees it: Math.round with a missing value as 0.
pub fn experience_total(total: f64) -> f64 {
    if total.is_nan() { 0.0 } else { (total + 0.5).floor() }
}

/// Share of the rounded pool for the skill at `index` out of `count` skills: an equal floor
/// share, plus one point for each of the first `remainder` skills.
pub fn experience_share(total: f64, count: f64, index: f64) -> f64 {
    let amount = experience_total(total);
    // Same as `!(count > 0.0) || !(amount > 0.0)`: NaN in either returns 0.
    if count.is_nan() || count <= 0.0 || amount.is_nan() || amount <= 0.0 {
        return 0.0;
    }
    let per = (amount / count).floor();
    let remainder = amount - per * count;
    per + if index < remainder { 1.0 } else { 0.0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn explicit_reward_wins_when_finite_and_non_negative() {
        assert_eq!(reputation_for_task(12.0, 9.0), 12.0);
        assert_eq!(reputation_for_task(0.0, 9.0), 0.0);
    }

    #[test]
    fn otherwise_five_per_difficulty_with_floor_one() {
        assert_eq!(reputation_for_task(f64::NAN, 3.0), 15.0);
        assert_eq!(reputation_for_task(f64::NAN, 0.0), 5.0);
        assert_eq!(reputation_for_task(-4.0, 0.1), 1.0);
    }

    #[test]
    fn experience_splits_evenly_with_remainder_to_earliest() {
        // 10 over 3 skills: 4, 3, 3
        assert_eq!(experience_share(10.0, 3.0, 0.0), 4.0);
        assert_eq!(experience_share(10.0, 3.0, 1.0), 3.0);
        assert_eq!(experience_share(10.0, 3.0, 2.0), 3.0);
    }

    #[test]
    fn experience_rounds_half_up_and_ignores_nonpositive() {
        assert_eq!(experience_total(2.5), 3.0);
        assert_eq!(experience_total(f64::NAN), 0.0);
        assert_eq!(experience_share(-3.0, 2.0, 0.0), 0.0);
        assert_eq!(experience_share(5.0, 0.0, 0.0), 0.0);
    }
}
