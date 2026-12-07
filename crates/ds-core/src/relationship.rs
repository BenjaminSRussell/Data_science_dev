//! NPC relationship rules (src/js/game/RelationshipEmotionSystem.js): the
//! emotional modifier applied to a relationship change, and the per-action
//! change table. JS passes the NPC's fields and the context values, coerced
//! with the same Number() / `|| 0` the original used.

use crate::js_math;

/// Largest single neglect penalty, so one day can't wipe a relationship (#1548)
pub const MAX_NEGLECT_PENALTY: f64 = 10.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModifierInput {
    pub change: f64,
    pub trust: f64,
    pub fear: f64,
    pub anger: f64,
}

/// Emotional modifier: positive changes scale with trust and fall with fear,
/// negative changes grow with anger. Rounded to one decimal, as before.
/// A zero or NaN change returns 0.
pub fn emotional_modifier(input: &ModifierInput) -> f64 {
    let change = input.change;
    if change == 0.0 || change.is_nan() {
        return 0.0;
    }
    if change > 0.0 {
        let factor = (0.5 + input.trust / 100.0) * (1.0 - input.fear / 200.0);
        return js_math::round(change * factor * 10.0) / 10.0;
    }
    js_math::round(change * (1.0 + input.anger / 100.0) * 10.0) / 10.0
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangeInput {
    pub action: String,
    /// NPC type, '' when missing (matches no rule)
    pub npc_type: String,
    /// NPC personality, '' when missing
    pub personality: String,
    /// romanceOptions.minEthics as a number; NaN when missing (never exceeds ethics)
    pub romance_min_ethics: f64,
    pub ethics: f64,
    pub current_rel: f64,
    /// daysSinceLastTalk with `|| 0` already applied
    pub days_since_last_talk: f64,
    /// debt with `|| 0` already applied
    pub debt: f64,
}

/// Relationship change for one action. Unknown actions change nothing.
pub fn relationship_change(input: &ChangeInput) -> f64 {
    let romance = input.npc_type == "romance";
    let mut change = 0.0;

    // Ethics-based actions
    if input.action == "unethical_choice" {
        if romance && input.romance_min_ethics > input.ethics {
            change = -15.0; // Romantic partner leaves if ethics drop
        } else if input.personality == "professional" {
            change = -10.0;
        } else {
            change = -5.0;
        }
    }

    // Neglect (not talking to NPCs); capped so one day can't wipe a relationship
    if input.action == "neglect" {
        let days = input.days_since_last_talk;
        if days > 7.0 && romance {
            change = -js_math::min(MAX_NEGLECT_PENALTY, 5.0 * (days - 7.0)); // Accelerating penalty
        } else if days > 14.0 {
            change = -2.0;
        }
    }

    // Betrayal
    if input.action == "betrayal" {
        change = if input.current_rel > 60.0 { -30.0 } else { -15.0 };
    }

    // Positive actions. Gifts are scored only by NPCManager.giveGift (#1306).
    if input.action == "help" {
        change = 8.0;
    }
    if input.action == "support" {
        change = 12.0;
    }

    // Money issues (for romantic partners)
    if input.action == "financial_stress" && romance && input.debt > 5000.0 {
        change = -5.0;
    }

    change
}

#[cfg(test)]
mod tests {
    use super::*;

    fn modifier(change: f64, trust: f64, fear: f64, anger: f64) -> f64 {
        emotional_modifier(&ModifierInput {
            change,
            trust,
            fear,
            anger,
        })
    }

    #[test]
    fn zero_and_nan_changes_are_zero() {
        assert_eq!(modifier(0.0, 50.0, 0.0, 0.0), 0.0);
        assert_eq!(modifier(f64::NAN, 50.0, 0.0, 0.0), 0.0);
    }

    #[test]
    fn trust_amplifies_gains_and_fear_dampens_them() {
        // (0.5 + 1.0) * (1 - 0) = 1.5 -> 10 * 1.5 = 15
        assert_eq!(modifier(10.0, 100.0, 0.0, 0.0), 15.0);
        // (0.5 + 0.5) * (1 - 0.5) = 0.5 -> 10 * 0.5 = 5
        assert_eq!(modifier(10.0, 50.0, 100.0, 0.0), 5.0);
    }

    #[test]
    fn anger_amplifies_losses() {
        assert_eq!(modifier(-10.0, 0.0, 0.0, 50.0), -15.0);
    }

    fn change(action: &str, npc_type: &str, rel: f64, days: f64, debt: f64) -> f64 {
        relationship_change(&ChangeInput {
            action: action.into(),
            npc_type: npc_type.into(),
            personality: String::new(),
            romance_min_ethics: f64::NAN,
            ethics: 50.0,
            current_rel: rel,
            days_since_last_talk: days,
            debt,
        })
    }

    #[test]
    fn neglect_penalty_accelerates_for_romance_and_caps() {
        assert_eq!(change("neglect", "romance", 0.0, 9.0, 0.0), -10.0);
        assert_eq!(change("neglect", "romance", 0.0, 100.0, 0.0), -10.0);
        assert_eq!(change("neglect", "friend", 0.0, 20.0, 0.0), -2.0);
        assert_eq!(change("neglect", "friend", 0.0, 10.0, 0.0), 0.0);
    }

    #[test]
    fn betrayal_scales_with_relationship_and_debt_stress_needs_romance() {
        assert_eq!(change("betrayal", "friend", 80.0, 0.0, 0.0), -30.0);
        assert_eq!(change("betrayal", "friend", 10.0, 0.0, 0.0), -15.0);
        assert_eq!(change("financial_stress", "romance", 0.0, 0.0, 6000.0), -5.0);
        assert_eq!(change("financial_stress", "friend", 0.0, 0.0, 6000.0), 0.0);
    }
}
