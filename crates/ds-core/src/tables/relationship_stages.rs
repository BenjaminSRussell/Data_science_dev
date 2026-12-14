//! Table from `src/js/data/relationshipStages.js` (data tier): the relationship-stage
//! scale. The JS module freezes the array and each row after the getter, and keeps
//! `relationshipStage()` (which calls `relationshipStageIndex`) in JS.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One relationship stage, fields in the JS key order.
#[derive(Serialize)]
pub struct RelationshipStage {
    pub tier: &'static str,
    pub label: &'static str,
    pub min: u32,
    pub color: &'static str,
}

/// `RELATIONSHIP_STAGES`, lowest floor first.
pub const RELATIONSHIP_STAGES: [RelationshipStage; 5] = [
    RelationshipStage {
        tier: "stranger",
        label: "Stranger",
        min: 0,
        color: "#888",
    },
    RelationshipStage {
        tier: "friendly",
        label: "Friendly",
        min: 20,
        color: "#4ecdc4",
    },
    RelationshipStage {
        tier: "acquaintance",
        label: "Acquaintance",
        min: 40,
        color: "#6bcb77",
    },
    RelationshipStage {
        tier: "friend",
        label: "Friend",
        min: 60,
        color: "#a855f7",
    },
    RelationshipStage {
        tier: "close_friend",
        label: "Close Friend",
        min: 80,
        color: "#ffd93d",
    },
];

/// `RELATIONSHIP_STAGES` as a plain (unfrozen) JS array; the JS module freezes it.
#[wasm_bindgen(js_name = tableRelationshipStages)]
pub fn table_relationship_stages() -> Result<JsValue, JsValue> {
    super::to_js(&RELATIONSHIP_STAGES)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn five_stages_unique_tiers_rising_floors() {
        assert_eq!(RELATIONSHIP_STAGES.len(), 5);
        assert_eq!(RELATIONSHIP_STAGES[0].min, 0);
        for w in RELATIONSHIP_STAGES.windows(2) {
            assert!(w[0].min < w[1].min);
        }
        for (i, a) in RELATIONSHIP_STAGES.iter().enumerate() {
            for b in &RELATIONSHIP_STAGES[i + 1..] {
                assert_ne!(a.tier, b.tier);
            }
        }
    }

    #[test]
    fn known_row() {
        let s = &RELATIONSHIP_STAGES[4];
        assert_eq!(
            (s.tier, s.label, s.min, s.color),
            ("close_friend", "Close Friend", 80, "#ffd93d")
        );
    }
}
