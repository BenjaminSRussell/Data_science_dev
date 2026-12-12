//! Romance stage milestones (src/js/game/romance/RomanceProgressionSystem.js
//! increaseRelationship, #2059, #1414). After the points change, JS passes the
//! new points, the stage and whether proposing was already open. This module
//! says which of the two next steps are open and whether proposing just opened.
//! The points sum and clamp stay in JS.

/// Points needed before the player may start dating (DATING_POINTS)
pub const DATING_POINTS: f64 = 50.0;
/// Points needed before the player may propose (PROPOSE_POINTS)
pub const PROPOSE_POINTS: f64 = 100.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MilestoneInput {
    /// Relationship points after the change (already clamped in JS)
    pub points: f64,
    /// Relationship stage, '' when missing (matches no stage)
    pub stage: String,
    /// Whether proposing was already open before the change
    pub was_proposable: bool,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MilestoneOutput {
    pub can_start_dating: bool,
    pub can_propose: bool,
    /// Proposing is open now and was not before
    pub propose_unlocked: bool,
}

/// Which milestones are open for this stage and point total.
pub fn milestones(input: &MilestoneInput) -> MilestoneOutput {
    let can_start_dating = input.stage == "none" && input.points >= DATING_POINTS;
    let can_propose = input.stage == "dating" && input.points >= PROPOSE_POINTS;
    MilestoneOutput {
        can_start_dating,
        can_propose,
        propose_unlocked: can_propose && !input.was_proposable,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(points: f64, stage: &str, was_proposable: bool) -> MilestoneOutput {
        milestones(&MilestoneInput {
            points,
            stage: stage.into(),
            was_proposable,
        })
    }

    #[test]
    fn dating_opens_at_fifty_from_none() {
        assert!(run(50.0, "none", false).can_start_dating);
        assert!(!run(49.0, "none", false).can_start_dating);
        assert!(!run(60.0, "dating", false).can_start_dating);
    }

    #[test]
    fn propose_opens_at_hundred_while_dating() {
        assert!(run(100.0, "dating", false).can_propose);
        assert!(!run(99.0, "dating", false).can_propose);
        assert!(!run(150.0, "none", false).can_propose);
    }

    #[test]
    fn propose_unlocked_only_on_the_change_that_opens_it() {
        assert!(run(100.0, "dating", false).propose_unlocked);
        assert!(!run(120.0, "dating", true).propose_unlocked);
    }
}
