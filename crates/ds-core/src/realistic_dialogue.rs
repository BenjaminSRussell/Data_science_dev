//! Realistic dialogue rules (src/js/game/RealisticDialogueSystem.js): relationship thresholds,
//! which pattern list a line comes from, the emotion a relationship implies, breakup line choice,
//! and the random-draw cutoffs for fillers and trailing off. The dialogue text, string-to-code
//! mapping and the `Math.random` draws stay in JS; the draws are passed in, so parity is exact.
//! Comparisons are the JS ones, so NaN fails every `>` and `<` test, as in JS.

/// Happy reactions and positive responses above this.
pub const WARM: f64 = 60.0;
/// Strongest happiness (emotional goodbyes) above this.
pub const CLOSE: f64 = 80.0;
/// Anger and conflict below this.
pub const COLD: f64 = 30.0;
/// High concern above this.
const CONCERN: f64 = 50.0;

/// Situation codes (JS maps the strings).
pub const SIT_OTHER: u32 = 0;
pub const SIT_GOODBYE: u32 = 1;
pub const SIT_CRISIS: u32 = 2;
pub const SIT_CONFLICT: u32 = 3;

/// Emotion codes (JS maps the strings).
pub const EMO_OTHER: u32 = 0;
pub const EMO_NEUTRAL: u32 = 1;
pub const EMO_HAPPY: u32 = 2;
pub const EMO_ANGRY: u32 = 3;
pub const EMO_WORRIED: u32 = 4;

/// Personality codes (JS maps the strings).
pub const PERS_OTHER: u32 = 0;
pub const PERS_FRIENDLY: u32 = 1;
pub const PERS_PROFESSIONAL: u32 = 2;

/// Pattern list ids, in the order of the JS `PATTERN_KEYS` table.
pub const GOODBYE_EMOTIONAL: u32 = 0;
pub const GOODBYE_FORMAL: u32 = 1;
pub const GOODBYE_CASUAL: u32 = 2;
pub const CONCERN_HIGH: u32 = 3;
pub const CONCERN_LOW: u32 = 4;
pub const HAPPINESS_STRONG: u32 = 5;
pub const HAPPINESS_MILD: u32 = 6;
pub const ANGER_STRONG: u32 = 7;
pub const ANGER_MILD: u32 = 8;
pub const GREETING_FRIENDLY: u32 = 9;
pub const GREETING_FORMAL: u32 = 10;
pub const GREETING_CASUAL: u32 = 11;
/// Set on a pattern id when the line is spoken as 'worried' (crisis with a neutral emotion).
pub const SPEAK_WORRIED: u32 = 16;

/// conversationSituation, conflict half: anger at 40 or more, or a cold relationship with a
/// hostile personality.
pub fn situation_is_conflict(anger: f64, rel: f64, hostile: bool) -> bool {
    anger >= 40.0 || (rel < COLD && hostile)
}

/// conversationSituation, crisis half: fear at 40 or more.
pub fn situation_is_crisis(fear: f64) -> bool {
    fear >= 40.0
}

/// Whether generateDialogue compares the relationship for this situation and emotion (each such
/// branch compares it exactly once). JS only coerces the relationship when this is true.
pub fn uses_relationship(situation: u32, emotion: u32) -> bool {
    if situation == SIT_GOODBYE || (situation == SIT_CRISIS && emotion != EMO_HAPPY) {
        return true;
    }
    if emotion == EMO_HAPPY || emotion == EMO_ANGRY {
        return true;
    }
    situation != SIT_CONFLICT && emotion == EMO_WORRIED
}

/// generateDialogue: the pattern list id, plus `SPEAK_WORRIED` when a crisis line is spoken as
/// worried. The situation is checked first, then emotion, then personality.
pub fn dialogue_pattern(situation: u32, emotion: u32, personality: u32, rel: f64) -> u32 {
    if situation == SIT_GOODBYE {
        return if rel > CLOSE {
            GOODBYE_EMOTIONAL
        } else if personality == PERS_PROFESSIONAL {
            GOODBYE_FORMAL
        } else {
            GOODBYE_CASUAL
        };
    }
    if situation == SIT_CRISIS && emotion != EMO_HAPPY {
        let id = if rel > CONCERN { CONCERN_HIGH } else { CONCERN_LOW };
        let worried = if emotion == EMO_NEUTRAL { SPEAK_WORRIED } else { 0 };
        return id | worried;
    }
    match emotion {
        EMO_HAPPY if rel > WARM => HAPPINESS_STRONG,
        EMO_HAPPY => HAPPINESS_MILD,
        EMO_ANGRY if rel < COLD => ANGER_STRONG,
        EMO_ANGRY => ANGER_MILD,
        _ if situation == SIT_CONFLICT => ANGER_MILD,
        EMO_WORRIED if rel > CONCERN => CONCERN_HIGH,
        EMO_WORRIED => CONCERN_LOW,
        _ => match personality {
            PERS_FRIENDLY => GREETING_FRIENDLY,
            PERS_PROFESSIONAL => GREETING_FORMAL,
            _ => GREETING_CASUAL,
        },
    }
}

/// determineEmotion: happy (worried in a crisis) when warm, angry (in a conflict) when cold,
/// otherwise neutral. Returns an emotion code.
pub fn determine_emotion(rel: f64, situation: u32) -> u32 {
    if rel > WARM && situation == SIT_CRISIS {
        EMO_WORRIED
    } else if rel > WARM {
        EMO_HAPPY
    } else if rel < COLD && situation == SIT_CONFLICT {
        EMO_ANGRY
    } else {
        EMO_NEUTRAL
    }
}

/// Breakup reason codes (JS maps the strings).
pub const REASON_OTHER: u32 = 0;
pub const REASON_ETHICS: u32 = 1;
pub const REASON_NEGLECT: u32 = 2;
pub const REASON_MONEY: u32 = 3;
pub const REASON_BETRAYAL: u32 = 4;

/// generateBreakupDialogue: line index 0 ethics-warm, 1 ethics-cold, 2 neglect, 3 money,
/// 4 betrayal-warm, 5 betrayal-cold, 6 default.
pub fn breakup_line(rel: f64, reason: u32) -> u32 {
    match reason {
        REASON_ETHICS if rel > WARM => 0,
        REASON_ETHICS => 1,
        REASON_NEGLECT => 2,
        REASON_MONEY => 3,
        REASON_BETRAYAL if rel > WARM => 4,
        REASON_BETRAYAL => 5,
        _ => 6,
    }
}

/// generateEmotionalResponse: the warm (positive) side above WARM.
pub fn is_warm(rel: f64) -> bool {
    rel > WARM
}

/// `Math.floor(r * len)`, the JS random index (NaN stays NaN, as JS indexes with it).
pub fn random_index(r: f64, len: f64) -> f64 {
    (r * len).floor()
}

/// addNaturalSpeech: a casual speaker adds a filler when the draw is above 0.7.
pub fn filler_fires(r: f64) -> bool {
    r > 0.7
}

/// addNaturalSpeech: the filler goes after the line when the draw is above 0.5.
pub fn filler_is_suffix(r: f64) -> bool {
    r > 0.5
}

/// addNaturalSpeech: an uncertain speaker trails off when the draw is above 0.8.
pub fn trails_off(r: f64) -> bool {
    r > 0.8
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn situation_halves() {
        assert!(situation_is_conflict(40.0, 50.0, false));
        assert!(situation_is_conflict(0.0, 29.0, true));
        assert!(!situation_is_conflict(0.0, 30.0, true));
        assert!(!situation_is_conflict(f64::NAN, f64::NAN, true));
        assert!(situation_is_crisis(40.0));
        assert!(!situation_is_crisis(f64::NAN));
    }

    fn p(situation: u32, emotion: u32, personality: u32, rel: f64) -> u32 {
        dialogue_pattern(situation, emotion, personality, rel)
    }

    #[test]
    fn goodbye_and_crisis_come_first() {
        let worried_high = CONCERN_HIGH | SPEAK_WORRIED;
        assert_eq!(p(SIT_GOODBYE, EMO_HAPPY, PERS_FRIENDLY, 81.0), GOODBYE_EMOTIONAL);
        assert_eq!(p(SIT_GOODBYE, EMO_HAPPY, PERS_PROFESSIONAL, 80.0), GOODBYE_FORMAL);
        assert_eq!(p(SIT_GOODBYE, EMO_HAPPY, PERS_OTHER, f64::NAN), GOODBYE_CASUAL);
        assert_eq!(p(SIT_CRISIS, EMO_NEUTRAL, PERS_OTHER, 51.0), worried_high);
        assert_eq!(p(SIT_CRISIS, EMO_ANGRY, PERS_OTHER, 50.0), CONCERN_LOW);
        assert_eq!(p(SIT_CRISIS, EMO_HAPPY, PERS_OTHER, 61.0), HAPPINESS_STRONG);
    }

    #[test]
    fn emotion_then_personality() {
        assert_eq!(p(SIT_OTHER, EMO_HAPPY, PERS_OTHER, 60.0), HAPPINESS_MILD);
        assert_eq!(p(SIT_OTHER, EMO_ANGRY, PERS_OTHER, 29.0), ANGER_STRONG);
        assert_eq!(p(SIT_OTHER, EMO_ANGRY, PERS_OTHER, f64::NAN), ANGER_MILD);
        assert_eq!(p(SIT_CONFLICT, EMO_WORRIED, PERS_OTHER, 90.0), ANGER_MILD);
        assert_eq!(p(SIT_OTHER, EMO_WORRIED, PERS_OTHER, 50.0), CONCERN_LOW);
        assert_eq!(p(SIT_OTHER, EMO_OTHER, PERS_FRIENDLY, 0.0), GREETING_FRIENDLY);
        assert_eq!(p(SIT_OTHER, EMO_NEUTRAL, PERS_PROFESSIONAL, 0.0), GREETING_FORMAL);
        assert_eq!(p(SIT_OTHER, EMO_NEUTRAL, PERS_OTHER, 0.0), GREETING_CASUAL);
    }

    #[test]
    fn relationship_use_matches_branches() {
        assert!(uses_relationship(SIT_GOODBYE, EMO_OTHER));
        assert!(uses_relationship(SIT_CRISIS, EMO_NEUTRAL));
        assert!(uses_relationship(SIT_CRISIS, EMO_HAPPY));
        assert!(uses_relationship(SIT_CONFLICT, EMO_ANGRY));
        assert!(!uses_relationship(SIT_CONFLICT, EMO_WORRIED));
        assert!(uses_relationship(SIT_OTHER, EMO_WORRIED));
        assert!(!uses_relationship(SIT_OTHER, EMO_NEUTRAL));
    }

    #[test]
    fn emotion_and_breakup() {
        assert_eq!(determine_emotion(61.0, SIT_CRISIS), EMO_WORRIED);
        assert_eq!(determine_emotion(61.0, SIT_OTHER), EMO_HAPPY);
        assert_eq!(determine_emotion(29.0, SIT_CONFLICT), EMO_ANGRY);
        assert_eq!(determine_emotion(f64::NAN, SIT_CONFLICT), EMO_NEUTRAL);
        assert_eq!(breakup_line(61.0, REASON_ETHICS), 0);
        assert_eq!(breakup_line(60.0, REASON_BETRAYAL), 5);
        assert_eq!(breakup_line(0.0, REASON_OTHER), 6);
        assert!(is_warm(60.5) && !is_warm(60.0));
    }

    #[test]
    fn random_cutoffs() {
        assert_eq!(random_index(0.99, 4.0), 3.0);
        assert!(random_index(f64::NAN, 4.0).is_nan());
        assert!(filler_fires(0.71) && !filler_fires(0.7));
        assert!(filler_is_suffix(0.51) && !filler_is_suffix(0.5));
        assert!(trails_off(0.81) && !trails_off(0.8));
    }
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = realisticSituationIsConflict)]
pub fn situation_is_conflict_wasm(anger: f64, rel: f64, hostile: bool) -> bool {
    situation_is_conflict(anger, rel, hostile)
}

#[wasm_bindgen(js_name = realisticSituationIsCrisis)]
pub fn situation_is_crisis_wasm(fear: f64) -> bool {
    situation_is_crisis(fear)
}

#[wasm_bindgen(js_name = realisticUsesRelationship)]
pub fn uses_relationship_wasm(situation: u32, emotion: u32) -> bool {
    uses_relationship(situation, emotion)
}

#[wasm_bindgen(js_name = realisticDialoguePattern)]
pub fn dialogue_pattern_wasm(situation: u32, emotion: u32, personality: u32, rel: f64) -> u32 {
    dialogue_pattern(situation, emotion, personality, rel)
}

#[wasm_bindgen(js_name = realisticDetermineEmotion)]
pub fn determine_emotion_wasm(rel: f64, situation: u32) -> u32 {
    determine_emotion(rel, situation)
}

#[wasm_bindgen(js_name = realisticBreakupLine)]
pub fn breakup_line_wasm(rel: f64, reason: u32) -> u32 {
    breakup_line(rel, reason)
}

#[wasm_bindgen(js_name = realisticIsWarm)]
pub fn is_warm_wasm(rel: f64) -> bool {
    is_warm(rel)
}

#[wasm_bindgen(js_name = realisticRandomIndex)]
pub fn random_index_wasm(r: f64, len: f64) -> f64 {
    random_index(r, len)
}

#[wasm_bindgen(js_name = realisticFillerFires)]
pub fn filler_fires_wasm(r: f64) -> bool {
    filler_fires(r)
}

#[wasm_bindgen(js_name = realisticFillerIsSuffix)]
pub fn filler_is_suffix_wasm(r: f64) -> bool {
    filler_is_suffix(r)
}

#[wasm_bindgen(js_name = realisticTrailsOff)]
pub fn trails_off_wasm(r: f64) -> bool {
    trails_off(r)
}
