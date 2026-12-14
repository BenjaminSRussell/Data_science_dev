//! Table from `src/js/data/ranks.js` (data tier): the career rank ladder.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One career rank, fields in the JS key order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rank {
    pub id: u32,
    pub title: &'static str,
    pub salary_multiplier: f64,
    pub rep_required: u32,
    pub description: &'static str,
    pub perks: &'static [&'static str],
}

/// `RANKS`. Perk strings are only the ones EconomySystem.hasRankPerk applies (#2012).
pub const RANKS: [Rank; 7] = [
    Rank {
        id: 1,
        title: "Data Entry Clerk",
        salary_multiplier: 1.0,
        rep_required: 0,
        description: "You're just starting out. Time to prove yourself!",
        perks: &[],
    },
    Rank {
        id: 2,
        title: "Junior Analyst",
        salary_multiplier: 1.5,
        rep_required: 100,
        description: "You've shown basic competence. Keep improving!",
        perks: &[],
    },
    Rank {
        id: 3,
        title: "Data Analyst",
        salary_multiplier: 2.0,
        rep_required: 300,
        description: "A solid analyst who can handle most requests.",
        perks: &[],
    },
    Rank {
        id: 4,
        title: "Senior Analyst",
        salary_multiplier: 3.0,
        rep_required: 600,
        description: "Your visualizations are trusted across departments.",
        perks: &["Time bonus increased"],
    },
    Rank {
        id: 5,
        title: "Lead Data Scientist",
        salary_multiplier: 5.0,
        rep_required: 1200,
        description: "You lead visualization projects for the entire company.",
        perks: &["Boss tolerance increased"],
    },
    Rank {
        id: 6,
        title: "Principal Scientist",
        salary_multiplier: 8.0,
        rep_required: 2500,
        description: "Your work influences major business decisions.",
        perks: &["Premium clients"],
    },
    Rank {
        id: 7,
        title: "Chief Data Officer",
        salary_multiplier: 15.0,
        rep_required: 5000,
        description: "You've reached the top. The data world is yours!",
        perks: &["Maximum bonuses"],
    },
];

/// `RANKS` as a plain JS array.
#[wasm_bindgen(js_name = tableRanks)]
pub fn table_ranks() -> Result<JsValue, JsValue> {
    super::to_js(&RANKS)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seven_ranks_with_sequential_ids_and_rising_rep() {
        assert_eq!(RANKS.len(), 7);
        for (i, r) in RANKS.iter().enumerate() {
            assert_eq!(r.id as usize, i + 1);
        }
        for w in RANKS.windows(2) {
            assert!(w[0].rep_required < w[1].rep_required);
        }
    }

    #[test]
    fn known_row() {
        let r = &RANKS[4];
        assert_eq!(r.title, "Lead Data Scientist");
        assert_eq!(r.salary_multiplier, 5.0);
        assert_eq!(r.rep_required, 1200);
        assert_eq!(r.perks, &["Boss tolerance increased"]);
    }
}
