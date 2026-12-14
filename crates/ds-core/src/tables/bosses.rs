//! Tables from `src/js/data/bosses.js` (data tier): `BOSS_MOODS` and `BOSSES`.
//! Every boss row has the same shape, so there are no optional keys.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// The six boss moods, shared with the old character mood system (#2227).
pub const BOSS_MOODS: [&str; 6] = ["excited", "happy", "neutral", "tired", "stressed", "frustrated"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BossPreferences {
    pub likes_chart_types: &'static [&'static str],
    pub dislikes_chart_types: &'static [&'static str],
    pub values_clarity: bool,
    pub values_creativity: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Boss {
    pub id: &'static str,
    pub name: &'static str,
    pub title: &'static str,
    pub avatar: &'static str,
    pub mood: &'static str,
    pub personality: &'static str,
    pub strictness: f64,
    pub preferences: BossPreferences,
    pub task_intro: &'static str,
    pub success_responses: &'static [&'static str],
    pub fail_responses: &'static [&'static str],
}

pub static BOSSES: [Boss; 6] = [
    Boss {
        id: "anderson",
        name: "Mr. Anderson",
        title: "Department Head",
        avatar: "/assets/characters/bosses/anderson.png",
        mood: "neutral",
        personality: "traditional",
        strictness: 1.0,
        preferences: BossPreferences {
            likes_chart_types: &["bar", "line"],
            dislikes_chart_types: &["radar"],
            values_clarity: true,
            values_creativity: false,
        },
        task_intro: "I need a clear, professional visualization for the board meeting.",
        success_responses: &[
            "This is exactly what I needed. Well done.",
            "Clean and professional. The board will appreciate this.",
            "Good work. Keep this up.",
        ],
        fail_responses: &[
            "This isn't what I asked for. Please review the requirements.",
            "I expected better. This needs work.",
            "The board won't accept this. Try again.",
        ],
    },
    Boss {
        id: "chen",
        name: "Dr. Sarah Chen",
        title: "Head of Analytics",
        avatar: "/assets/characters/bosses/chen.png",
        mood: "stressed",
        personality: "perfectionist",
        strictness: 1.3,
        preferences: BossPreferences {
            likes_chart_types: &["scatter", "line", "radar"],
            dislikes_chart_types: &["pie"],
            values_clarity: true,
            values_creativity: true,
        },
        task_intro: "I need rigorous, scientifically sound visualizations. Precision matters.",
        success_responses: &[
            "Excellent methodology. Your visualization tells the story perfectly.",
            "This meets my standards. I'm impressed.",
            "Statistically sound and visually clear. Outstanding.",
        ],
        fail_responses: &[
            "This lacks rigor. The methodology is questionable.",
            "I see several issues with your approach. Let's discuss.",
            "This wouldn't survive peer review. Rethink your approach.",
        ],
    },
    Boss {
        id: "martinez",
        name: "Carlos Martinez",
        title: "Marketing Director",
        avatar: "/assets/characters/bosses/martinez.png",
        mood: "happy",
        personality: "creative",
        strictness: 0.8,
        preferences: BossPreferences {
            likes_chart_types: &["pie", "doughnut", "bar"],
            dislikes_chart_types: &["scatter"],
            values_clarity: false,
            values_creativity: true,
        },
        task_intro: "Make it pop! I want something that grabs attention.",
        success_responses: &[
            "Love it! This will look great in the campaign.",
            // The trailing space is in the original JS.
            "Now THAT'S what I'm talking about! ",
            "Perfect for social media. Great work!",
        ],
        fail_responses: &[
            "It's a bit... boring? Can we make it more exciting?",
            "I was hoping for something with more pizzazz.",
            "My grandmother could make this more interesting.",
        ],
    },
    Boss {
        id: "johnson",
        name: "Patricia Johnson",
        title: "CFO",
        avatar: "/assets/characters/bosses/johnson.png",
        mood: "frustrated",
        personality: "numbers-focused",
        strictness: 1.2,
        preferences: BossPreferences {
            likes_chart_types: &["bar", "line"],
            dislikes_chart_types: &["doughnut", "radar"],
            values_clarity: true,
            values_creativity: false,
        },
        task_intro: "I need accurate financial data visualization. Every number matters.",
        success_responses: &[
            "The numbers check out. Good work.",
            "Clear and accurate. This is what I needed.",
            "Acceptable. Send it to my office.",
        ],
        fail_responses: &[
            "I found discrepancies. Double-check your math.",
            "This doesn't match our records. Verify the data.",
            "Inaccurate. This could cost us millions if we present it.",
        ],
    },
    Boss {
        id: "kim",
        name: "Alex Kim",
        title: "Product Manager",
        avatar: "/assets/characters/bosses/kim.png",
        mood: "excited",
        personality: "fast-paced",
        strictness: 0.9,
        preferences: BossPreferences {
            likes_chart_types: &["line", "bar"],
            dislikes_chart_types: &[],
            values_clarity: true,
            values_creativity: true,
        },
        task_intro: "I need this quick for the sprint review. Simple but effective!",
        success_responses: &[
            "Ship it! This is exactly what we needed.",
            "Great turnaround time and quality. Nice!",
            "The stakeholders will love this. Thanks!",
        ],
        fail_responses: &[
            "We don't have time for revisions. This needs to be better.",
            "The team expected more from this. Let's iterate.",
            "Hmm, not quite there. Can you rush a fix?",
        ],
    },
    Boss {
        id: "williams",
        name: "Dr. James Williams",
        title: "Research Director",
        avatar: "/assets/characters/bosses/williams.png",
        mood: "tired",
        personality: "academic",
        strictness: 1.15,
        preferences: BossPreferences {
            likes_chart_types: &["scatter", "line", "radar", "bar"],
            dislikes_chart_types: &["pie"],
            values_clarity: true,
            values_creativity: false,
        },
        task_intro: "I need publication-quality visualizations for our research paper.",
        success_responses: &[
            "This meets academic standards. Excellent work.",
            "The peer reviewers will find no fault with this.",
            "Rigorous and well-presented. Impressive.",
        ],
        fail_responses: &[
            "This wouldn't pass peer review in its current state.",
            "The visualization lacks academic rigor.",
            "I suggest reviewing best practices in data visualization.",
        ],
    },
];

#[wasm_bindgen(js_name = tableBossMoods)]
pub fn table_boss_moods() -> Result<JsValue, JsValue> {
    super::to_js(&BOSS_MOODS)
}

#[wasm_bindgen(js_name = tableBosses)]
pub fn table_bosses() -> Result<JsValue, JsValue> {
    super::to_js(&BOSSES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn counts() {
        assert_eq!(BOSS_MOODS.len(), 6);
        assert_eq!(BOSSES.len(), 6);
        for b in &BOSSES {
            assert_eq!(b.success_responses.len(), 3);
            assert_eq!(b.fail_responses.len(), 3);
        }
    }

    #[test]
    fn ids_unique_and_moods_known() {
        let ids: HashSet<_> = BOSSES.iter().map(|b| b.id).collect();
        assert_eq!(ids.len(), BOSSES.len());
        for b in &BOSSES {
            assert!(BOSS_MOODS.contains(&b.mood), "{} has unknown mood {}", b.id, b.mood);
        }
    }

    #[test]
    fn known_row() {
        let b = &BOSSES[5];
        assert_eq!(b.id, "williams");
        assert_eq!(b.strictness, 1.15);
        assert_eq!(b.preferences.likes_chart_types, ["scatter", "line", "radar", "bar"]);
        assert!(BOSSES[4].preferences.dislikes_chart_types.is_empty());
    }
}
