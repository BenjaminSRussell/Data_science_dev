//! AchievementSystem rules (from src/js/game/AchievementSystem.js): which
//! milestone conditions hold for the current state, and which achievements
//! are newly earned. The names and descriptions are content and stay in JS;
//! so do the saved list cleanup, the badge rendering and the timestamps.

use crate::js_math;

/// Numeric state the achievement conditions read. The JS wrapper passes
/// `Number(..)` values (NaN allowed; `|| 0` is applied here).
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub tasks_completed: f64,
    pub rank_index: f64,
    pub perfect_scores: f64,
    pub total_earned: f64,
    pub completed_projects: f64,
    /// Every relationship value of the NPC manager, as numbers.
    pub relationships: Vec<f64>,
    pub crimes_committed: f64,
    pub total_days: f64,
}

/// Achievement ids in catalog order (JS ACHIEVEMENTS).
pub const IDS: [&str; 9] = [
    "first_task",
    "first_promotion",
    "perfect_chart",
    "earned_10k",
    "first_project",
    "close_friend",
    "first_crime",
    "first_year",
    "chief_data_officer",
];

/// Whether the condition for `id` holds. Unknown ids are never met.
pub fn met(id: &str, s: &Stats) -> bool {
    let n = js_math::or_zero;
    match id {
        "first_task" => n(s.tasks_completed) >= 1.0,
        "first_promotion" => n(s.rank_index) >= 1.0,
        "perfect_chart" => n(s.perfect_scores) >= 1.0,
        "earned_10k" => n(s.total_earned) >= 10000.0,
        "first_project" => s.completed_projects >= 1.0,
        "close_friend" => s.relationships.iter().any(|v| *v >= 80.0),
        "first_crime" => n(s.crimes_committed) >= 1.0,
        "first_year" => n(s.total_days) >= 365.0,
        "chief_data_officer" => n(s.rank_index) >= 6.0,
        _ => false,
    }
}

/// Ids whose condition holds and that are not already in `have`, in catalog order.
pub fn newly_earned(s: &Stats, have: &[String]) -> Vec<String> {
    IDS.iter()
        .filter(|id| !have.iter().any(|h| h == *id) && met(id, s))
        .map(|id| id.to_string())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> Stats {
        Stats {
            tasks_completed: 0.0,
            rank_index: 0.0,
            perfect_scores: 0.0,
            total_earned: 0.0,
            completed_projects: 0.0,
            relationships: vec![],
            crimes_committed: 0.0,
            total_days: 0.0,
        }
    }

    #[test]
    fn thresholds() {
        let mut s = base();
        assert!(newly_earned(&s, &[]).is_empty());
        s.tasks_completed = 1.0;
        s.total_earned = 10000.0;
        s.total_days = 365.0;
        s.rank_index = 6.0;
        let got = newly_earned(&s, &[]);
        assert_eq!(
            got,
            vec![
                "first_task",
                "first_promotion",
                "earned_10k",
                "first_year",
                "chief_data_officer"
            ]
        );
    }

    #[test]
    fn already_have_is_skipped_and_nan_is_zero() {
        let mut s = base();
        s.tasks_completed = f64::NAN;
        s.perfect_scores = 2.0;
        assert_eq!(newly_earned(&s, &[]), vec!["perfect_chart"]);
        assert!(newly_earned(&s, &["perfect_chart".to_string()]).is_empty());
    }

    #[test]
    fn relationship_threshold() {
        let mut s = base();
        s.relationships = vec![79.9, f64::NAN];
        assert!(!met("close_friend", &s));
        s.relationships.push(80.0);
        assert!(met("close_friend", &s));
    }
}
