//! Career portfolio rules (from src/js/game/Portfolio.js): the schema version,
//! the migration decision for saved entries, the normalised entry numbers
//! (stars, scores, money, day), the list cap, domain/star filtering, the
//! domain list and the summary stats.
//!
//! The JS shell keeps everything that depends on JS values: it turns loosely
//! typed submissions into these inputs (`String()`, `Number()`, truthiness),
//! copies the chart config (any JS value), assembles the entry object in its
//! saved key order, exports the JSON and renders the modal.

use crate::js_math;

pub const SCHEMA_VERSION: u32 = 1;
pub const MAX_ENTRIES: usize = 100;

/// What to do with a saved entry, decided by its schema version.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Migration {
    /// From a newer build: kept exactly as saved, so a downgrade keeps it.
    Newer,
    /// No task id or name: dropped.
    Drop,
    /// Older or unversioned: rebuilt at the current version.
    Upgrade,
}

/// `schema_version` is the saved value when it is a number, else 0. Only an
/// integer counts as a version; anything else is treated as 0 (version 0 is
/// the unversioned format).
pub fn migration_action(schema_version: f64, has_id_or_name: bool) -> Migration {
    let version = if schema_version.is_finite() && schema_version.fract() == 0.0 {
        schema_version
    } else {
        0.0
    };
    if version > SCHEMA_VERSION as f64 {
        Migration::Newer
    } else if !has_id_or_name {
        Migration::Drop
    } else {
        Migration::Upgrade
    }
}

/// Stars: rounded and clamped to 1..=5; anything that is not finite is 1.
pub fn clamp_stars(n: f64) -> f64 {
    let v = js_math::round(n);
    if v.is_finite() {
        js_math::max(1.0, js_math::min(5.0, v))
    } else {
        1.0
    }
}

/// A score or money value: rounded to a whole number, 0 when not finite.
pub fn round_score(n: f64) -> f64 {
    if n.is_finite() { js_math::round(n) } else { 0.0 }
}

/// `x || 0` for a number: NaN and ±0 become +0.
fn or_zero(x: f64) -> f64 {
    js_math::or_zero(x)
}

/// Already-coerced submission facts. JS passes `None` where it used `||`
/// defaults (falsy name or domain) and `Number(...)` for every number.
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryInput {
    pub task_id: String,
    pub task_name: Option<String>,
    pub domain: Option<String>,
    pub difficulty: f64,
    pub stars: f64,
    pub chart_appropriateness: f64,
    pub visual_clarity: f64,
    pub data_accuracy: f64,
    pub raw_score: f64,
    pub money_earned: f64,
    pub day: f64,
    pub submitted_at: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scores {
    pub chart_appropriateness: f64,
    pub visual_clarity: f64,
    pub data_accuracy: f64,
    pub raw_score: f64,
}

/// The entry without its chart config (the JS shell adds that, in saved order).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    pub schema_version: u32,
    pub task_id: String,
    pub task_name: String,
    pub domain: String,
    pub difficulty: f64,
    pub stars: f64,
    pub scores: Scores,
    pub money_earned: f64,
    pub day: f64,
    pub submitted_at: f64,
}

pub fn make_entry(i: &EntryInput) -> Entry {
    Entry {
        schema_version: SCHEMA_VERSION,
        task_id: i.task_id.clone(),
        task_name: i.task_name.clone().unwrap_or_else(|| "Untitled task".to_string()),
        domain: i.domain.clone().unwrap_or_else(|| "general".to_string()),
        difficulty: or_zero(i.difficulty),
        stars: clamp_stars(i.stars),
        scores: Scores {
            chart_appropriateness: round_score(i.chart_appropriateness),
            visual_clarity: round_score(i.visual_clarity),
            data_accuracy: round_score(i.data_accuracy),
            raw_score: round_score(i.raw_score),
        },
        money_earned: round_score(i.money_earned),
        day: or_zero(i.day),
        submitted_at: or_zero(i.submitted_at),
    }
}

/// Index a list is read from so that only the newest MAX_ENTRIES remain
/// (`slice(-MAX_ENTRIES)`).
pub fn keep_from(len: usize) -> usize {
    len.saturating_sub(MAX_ENTRIES)
}

#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilterInput {
    /// `Number(entry.stars || 0)` for each entry
    pub stars: Vec<f64>,
    /// the entry's domain when it is a string, else None
    pub domains: Vec<Option<String>>,
    /// None (or 'all' / '') matches every domain
    pub domain: Option<String>,
    pub min_stars: f64,
}

/// Indexes of the entries kept by filterPortfolio, in list order.
pub fn filter_indexes(input: &FilterInput) -> Vec<usize> {
    let any_domain = match input.domain.as_deref() {
        None | Some("") | Some("all") => true,
        Some(_) => false,
    };
    input
        .stars
        .iter()
        .enumerate()
        .filter(|(i, stars)| {
            let domain_ok = any_domain
                || match (&input.domains[*i], input.domain.as_deref()) {
                    (Some(d), Some(want)) => d == want,
                    _ => false,
                };
            domain_ok && **stars >= input.min_stars
        })
        .map(|(i, _)| i)
        .collect()
}

#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListInput {
    pub stars: Vec<f64>,
    pub domains: Vec<Option<String>>,
}

/// Sorted distinct domains, sorted by UTF-16 code units like Array#sort.
pub fn domains(input: &ListInput) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for d in input.domains.iter().flatten() {
        if !out.contains(d) {
            out.push(d.clone());
        }
    }
    out.sort_by(|a, b| a.encode_utf16().cmp(b.encode_utf16()));
    out
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub count: usize,
    pub average_stars: f64,
    pub five_star: usize,
}

pub fn stats(input: &ListInput) -> Stats {
    let n = input.stars.len();
    // Each value is already `Number(stars || 0)`, so NaN only comes from junk
    let sum: f64 = input.stars.iter().fold(0.0, |acc, s| acc + s);
    let avg = if n > 0 { sum / n as f64 } else { 0.0 };
    Stats {
        count: n,
        average_stars: js_math::round(avg * 10.0) / 10.0,
        five_star: input.stars.iter().filter(|s| **s == 5.0).count(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input() -> EntryInput {
        EntryInput {
            task_id: "ds_0021".into(),
            task_name: Some("Loan Default Risk".into()),
            domain: Some("finance".into()),
            difficulty: 8.2,
            stars: 4.0,
            chart_appropriateness: 88.4,
            visual_clarity: 77.6,
            data_accuracy: 90.0,
            raw_score: 84.2,
            money_earned: 350.0,
            day: 12.0,
            submitted_at: 1000.0,
        }
    }

    #[test]
    fn entry_rounds_and_defaults() {
        let e = make_entry(&input());
        assert_eq!(
            e.scores,
            Scores {
                chart_appropriateness: 88.0,
                visual_clarity: 78.0,
                data_accuracy: 90.0,
                raw_score: 84.0
            }
        );
        assert_eq!(e.stars, 4.0);
        let mut i = input();
        i.task_name = None;
        i.domain = None;
        i.stars = f64::NAN;
        i.difficulty = f64::NAN;
        i.chart_appropriateness = f64::INFINITY;
        let e = make_entry(&i);
        assert_eq!(e.task_name, "Untitled task");
        assert_eq!(e.domain, "general");
        assert_eq!(e.stars, 1.0);
        assert_eq!(e.difficulty, 0.0);
        assert_eq!(e.scores.chart_appropriateness, 0.0);
    }

    #[test]
    fn stars_clamp() {
        assert_eq!(clamp_stars(0.0), 1.0);
        assert_eq!(clamp_stars(9.0), 5.0);
        assert_eq!(clamp_stars(2.5), 3.0);
        assert_eq!(clamp_stars(-7.0), 1.0);
    }

    #[test]
    fn migration_by_version() {
        assert_eq!(migration_action(99.0, false), Migration::Newer);
        assert_eq!(migration_action(1.5, true), Migration::Upgrade);
        assert_eq!(migration_action(0.0, false), Migration::Drop);
        assert_eq!(migration_action(f64::NAN, true), Migration::Upgrade);
    }

    #[test]
    fn cap_keeps_newest() {
        assert_eq!(keep_from(10), 0);
        assert_eq!(keep_from(100), 0);
        assert_eq!(keep_from(103), 3);
    }

    #[test]
    fn filter_by_domain_and_stars() {
        let f = FilterInput {
            stars: vec![4.0, 2.0, 5.0],
            domains: vec![Some("a".into()), Some("b".into()), None],
            domain: Some("a".into()),
            min_stars: 3.0,
        };
        assert_eq!(filter_indexes(&f), vec![0]);
        let all = FilterInput {
            domain: Some("all".into()),
            domains: vec![Some("a".into()), Some("b".into()), None],
            ..f
        };
        assert_eq!(filter_indexes(&all), vec![0, 2]);
    }

    #[test]
    fn domains_sorted_distinct() {
        let l = ListInput {
            stars: vec![1.0; 3],
            domains: vec![Some("b".into()), Some("a".into()), Some("b".into())],
        };
        assert_eq!(domains(&l), vec!["a", "b"]);
    }

    #[test]
    fn stats_average_and_fives() {
        let l = ListInput {
            stars: vec![5.0, 4.0, 4.0],
            domains: vec![None, None, None],
        };
        assert_eq!(
            stats(&l),
            Stats {
                count: 3,
                average_stars: 4.3,
                five_star: 1
            }
        );
        let empty = ListInput {
            stars: vec![],
            domains: vec![],
        };
        assert_eq!(
            stats(&empty),
            Stats {
                count: 0,
                average_stars: 0.0,
                five_star: 0
            }
        );
    }
}
