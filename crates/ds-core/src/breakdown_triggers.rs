//! Breakdown triggers for a relationship change (src/js/game/dialogue/
//! EmotionalBreakdownSystem.js qualifyRelationshipChange, #1830, #2260). JS
//! records the change and reads the recent-drop totals before and after it, in
//! the same order as before. This module decides which breakdowns newly apply:
//! the cause itself (betrayal, rejection or jealousy), a recent drop crossing
//! 10 points, and a level falling through 20.

/// Recent-loss line for a relationship_drop trigger
pub const DROP_LINE: f64 = 10.0;
/// Low-relationship line for a low_relationship trigger
pub const LOW_LINE: f64 = 20.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TriggerInput {
    /// Cause of the change; '' when none was given
    pub cause: String,
    /// Change in relationship, already coerced with Number(..) || 0
    pub delta: f64,
    /// Recent-drop total before the change (0 unless the change is a drop)
    pub before_drop: f64,
    /// Recent-drop total after the change (0 unless the change is a drop)
    pub after_drop: f64,
    /// Level before the change; None when the new level is not a finite number
    pub before_level: Option<f64>,
    /// Level after the change
    pub level: f64,
}

/// Trigger names, most specific first.
pub fn triggers(input: &TriggerInput) -> Vec<String> {
    let mut out = Vec::new();
    if matches!(input.cause.as_str(), "betrayal" | "rejection" | "jealousy") {
        out.push(input.cause.clone());
    }
    if input.delta < 0.0 {
        if input.before_drop < DROP_LINE && input.after_drop >= DROP_LINE {
            out.push("relationship_drop".to_string());
        }
        if input.before_level.is_some_and(|before| before >= LOW_LINE) && input.level < LOW_LINE {
            out.push("low_relationship".to_string());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(cause: &str, delta: f64, before_drop: f64, after_drop: f64, before: Option<f64>, level: f64) -> Vec<String> {
        triggers(&TriggerInput {
            cause: cause.into(),
            delta,
            before_drop,
            after_drop,
            before_level: before,
            level,
        })
    }

    #[test]
    fn cause_is_reported_first() {
        assert_eq!(run("betrayal", 0.0, 0.0, 0.0, None, 50.0), vec!["betrayal"]);
        assert_eq!(run("other", 0.0, 0.0, 0.0, None, 50.0), Vec::<String>::new());
    }

    #[test]
    fn drop_crossing_ten_triggers_once() {
        assert_eq!(run("", -5.0, 4.0, 12.0, Some(60.0), 55.0), vec!["relationship_drop"]);
        assert!(run("", -5.0, 12.0, 15.0, Some(60.0), 55.0).is_empty());
    }

    #[test]
    fn falling_through_twenty_triggers_low_relationship() {
        assert_eq!(run("", -3.0, 0.0, 0.0, Some(21.0), 18.0), vec!["low_relationship"]);
        assert_eq!(run("", -3.0, 0.0, 0.0, Some(20.0), 19.0), vec!["low_relationship"]);
        assert!(run("", -3.0, 0.0, 0.0, Some(19.0), 18.0).is_empty());
        assert!(run("", -3.0, 0.0, 0.0, None, 18.0).is_empty());
    }
}

/// Clamp of a breakdown answer window to [min, max] seconds
/// (EmotionalBreakdownSystem.getQuickTimeSeconds).
pub fn clamp_qte(v: f64, min: f64, max: f64) -> f64 {
    crate::js_math::max(min, crate::js_math::min(max, v))
}

#[cfg(test)]
mod qte_tests {
    use super::*;

    #[test]
    fn qte_clamps_to_the_window() {
        assert_eq!(clamp_qte(2.0, 3.0, 30.0), 3.0);
        assert_eq!(clamp_qte(12.5, 3.0, 30.0), 12.5);
        assert_eq!(clamp_qte(45.0, 3.0, 30.0), 30.0);
    }
}
