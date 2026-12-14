//! Tables from `src/js/game/ProjectDatabase.js` (data tier): `PROJECT_TYPES` and
//! `CONTRACTS`. Both are plain literals. In the JS, a stage's `type` was written
//! as `PROJECT_TYPES.X`; that only names the same string, so here the stage
//! types point at the same Rust constants and serialize to the same strings.
//!
//! Rows differ in shape: `ethics`, `requirements` and `requiresLibrary` appear on
//! some contracts only; `site`, `creative` and `hardwareReq` on some stages only;
//! `requirements` is either `{ stat, value }` or `{ aiIntelligence }`; and
//! `xpReward` has different skill keys in different orders per contract. Missing
//! keys are `Option`s that are skipped; `xpReward` is an ordered list of pairs
//! written out as a map, so each object keeps its own key order.

use serde::ser::SerializeMap;
use serde::{Serialize, Serializer};
use wasm_bindgen::prelude::*;

pub const SCRAPING: &str = "scraping";
pub const CLEANING: &str = "cleaning";
pub const MODELING: &str = "modeling";
pub const GAME_DEV: &str = "game_dev";

/// `PROJECT_TYPES`.
#[derive(Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub struct ProjectTypes {
    pub scraping: &'static str,
    pub cleaning: &'static str,
    pub modeling: &'static str,
    pub game_dev: &'static str,
}

/// `PROJECT_TYPES`.
pub const PROJECT_TYPES: ProjectTypes = ProjectTypes {
    scraping: SCRAPING,
    cleaning: CLEANING,
    modeling: MODELING,
    game_dev: GAME_DEV,
};

/// `xpReward`: skill id to XP, in the JS key order of that contract.
pub struct XpReward(pub &'static [(&'static str, u32)]);

impl Serialize for XpReward {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut map = serializer.serialize_map(Some(self.0.len()))?;
        for (skill, xp) in self.0 {
            map.serialize_entry(skill, xp)?;
        }
        map.end()
    }
}

/// `requirements`: either `{ stat, value }` or `{ aiIntelligence }`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Requirements {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stat: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub value: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ai_intelligence: Option<u32>,
}

/// One stage of a contract, keys in the JS order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stage {
    #[serde(rename = "type")]
    pub kind: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub site: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub creative: Option<bool>,
    pub name: &'static str,
    pub description: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hardware_req: Option<&'static str>,
    pub max_progress: u32,
}

/// One contract, keys in the JS order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Contract {
    pub id: &'static str,
    pub client: &'static str,
    pub title: &'static str,
    pub description: &'static str,
    pub difficulty: u32,
    pub reward: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ethics: Option<i32>,
    pub xp_reward: XpReward,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub requirements: Option<Requirements>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub requires_library: Option<&'static str>,
    pub stages: &'static [Stage],
}

const fn stage(kind: &'static str, name: &'static str, description: &'static str, max_progress: u32) -> Stage {
    Stage {
        kind,
        site: None,
        creative: None,
        name,
        description,
        hardware_req: None,
        max_progress,
    }
}

/// `CONTRACTS`.
pub const CONTRACTS: [Contract; 9] = [
    Contract {
        id: "crypto_scraper",
        client: "Mike Johnson",
        title: "Crypto Twitter Scraper",
        description: "I need a feed of all tweets mentioning $BTC for my trading bot.",
        difficulty: 1,
        reward: 800,
        ethics: None,
        xp_reward: XpReward(&[("python", 50), ("data_engineering", 20)]),
        requirements: None,
        requires_library: None,
        stages: &[
            Stage {
                // JS-rendered page: BeautifulSoup's static-site bonus does not apply (#2418)
                site: Some("dynamic"),
                ..stage(SCRAPING, "Data Collection", "Collect tweets mentioning $BTC.", 100)
            },
            stage(
                CLEANING,
                "Remove Bot Spam",
                "Filter out tweets containing scam links.",
                100,
            ),
        ],
    },
    Contract {
        id: "fashion_trends",
        client: "Bella Lux",
        title: "Fashion Trend Predictor",
        description: "Tell me what colors will be hot next season based on Instagram data.",
        difficulty: 2,
        // Gated (rep 200 + GPU) and the longest grind, so it has to out-earn
        // the ungated, ethics-costing loan_risk_model on XP and stay close on
        // cash; at 2500 / 70 XP it was worse on every axis (#2172)
        reward: 3800,
        ethics: None,
        xp_reward: XpReward(&[("statistics", 60), ("python", 55)]),
        requirements: Some(Requirements {
            stat: Some("reputation"),
            value: Some(200),
            ai_intelligence: None,
        }),
        requires_library: None,
        stages: &[
            // Long task
            stage(
                CLEANING,
                "Image Pre-processing",
                "Resize and normalize 50GB of images.",
                200,
            ),
            Stage {
                // Entry-level CUDA; id must exist in HARDWARE_PARTS
                hardware_req: Some("gpu_gtx1650"),
                ..stage(
                    MODELING,
                    "Train CNN Model",
                    "Train a Convolutional Neural Network.",
                    300,
                )
            },
        ],
    },
    Contract {
        id: "loan_risk_model",
        client: "Vinnie \"The Shark\"",
        title: "Risk Assessor 2.0",
        description: "Auto-approve loans for people who definitely... pay back.",
        difficulty: 3,
        reward: 5000,
        ethics: Some(-20), // Illegal-ish
        xp_reward: XpReward(&[("statistics", 100)]),
        requirements: None,
        requires_library: None,
        stages: &[
            stage(
                CLEANING,
                "Sanitize Data",
                "Remove PII (Personally Identifiable Information) to stay \"legal\".",
                150,
            ),
            stage(
                MODELING,
                "Train Risk Model",
                "xgboost model for default probability.",
                250,
            ),
        ],
    },
    Contract {
        id: "static_catalog_scraper",
        client: "Luna Books",
        title: "Static Catalog Scraper",
        description: "Pull titles and prices from a plain HTML catalog.",
        difficulty: 1,
        reward: 500,
        ethics: None,
        xp_reward: XpReward(&[("python", 30), ("data_engineering", 15)]),
        requirements: None,
        requires_library: None,
        stages: &[Stage {
            site: Some("static"),
            ..stage(
                SCRAPING,
                "Scrape Catalog Pages",
                "Walk static HTML. BeautifulSoup is built for this.",
                100,
            )
        }],
    },
    Contract {
        id: "dynamic_storefront_scraper",
        client: "Casey Lee",
        title: "Dynamic Scraper Contract",
        description: "The storefront is rendered by JavaScript. A static parser cannot see the products.",
        difficulty: 2,
        reward: 1200,
        ethics: None,
        xp_reward: XpReward(&[("python", 40), ("data_engineering", 30)]),
        requirements: None,
        requires_library: Some("lib_selenium"),
        stages: &[
            Stage {
                site: Some("dynamic"),
                ..stage(
                    SCRAPING,
                    "Drive the Dynamic Page",
                    "Selenium loads the JavaScript storefront and collects the rows.",
                    140,
                )
            },
            stage(
                CLEANING,
                "Normalize Product Rows",
                "Clean prices and drop empty listings.",
                80,
            ),
        ],
    },
    Contract {
        id: "basic_regression_contract",
        client: "Analytics Pro",
        title: "Basic Regression Contract",
        description: "Fit a regression on a tabular sales history.",
        difficulty: 2,
        reward: 1500,
        ethics: None,
        xp_reward: XpReward(&[("statistics", 40), ("machine_learning", 20)]),
        requirements: None,
        requires_library: Some("lib_sklearn"),
        stages: &[
            stage(
                CLEANING,
                "Prepare Features",
                "Clean the training table before the fit.",
                80,
            ),
            stage(MODELING, "Fit Regression", "Train a linear regression.", 120),
        ],
    },
    Contract {
        id: "basic_classification_contract",
        client: "Insight Systems",
        title: "Basic Classification Contract",
        description: "Classify customers into churn and stay.",
        difficulty: 2,
        reward: 1600,
        ethics: None,
        xp_reward: XpReward(&[("statistics", 25), ("machine_learning", 30)]),
        requirements: None,
        requires_library: Some("lib_sklearn"),
        stages: &[
            stage(CLEANING, "Label Cleanup", "Fix mislabeled rows.", 90),
            stage(MODELING, "Train Classifier", "Train a basic classifier.", 120),
        ],
    },
    Contract {
        id: "data_toy_prototype",
        client: "Sam Taylor",
        title: "Data Toy Prototype",
        description: "A small playful visual. Your AI companion's creativity carries this one.",
        difficulty: 1,
        reward: 400,
        ethics: None,
        xp_reward: XpReward(&[("python", 60)]),
        requirements: None,
        requires_library: None,
        stages: &[Stage {
            creative: Some(true),
            ..stage(
                GAME_DEV,
                "Sketch the Toy",
                "Prototype a tiny interactive data toy.",
                120,
            )
        }],
    },
    Contract {
        id: "complex_model_audit",
        client: "Helena Cho",
        title: "Complex Model Audit",
        description: "A production model with a noisy table. Opens once your AI companion is sharp enough to keep the error rate down.",
        difficulty: 2,
        // Gated on intelligenceRating (>= 4), so it must not strictly dominate
        // or lose to an ungated contract (#2172, #1806). Less cash than the
        // ethics-costing loan, less XP than fashion, more grind than a scraper.
        reward: 2200,
        ethics: None,
        xp_reward: XpReward(&[("machine_learning", 55), ("statistics", 35)]),
        requirements: Some(Requirements {
            stat: None,
            value: None,
            ai_intelligence: Some(4),
        }),
        requires_library: None,
        stages: &[
            stage(
                CLEANING,
                "Audit the Training Table",
                "High AI intelligence makes this pass faster and less buggy.",
                120,
            ),
            stage(
                MODELING,
                "Stress the Model",
                "Complex modeling the companion's rating unlocked.",
                180,
            ),
        ],
    },
];

/// `PROJECT_TYPES` as a plain JS object.
#[wasm_bindgen(js_name = tableProjectTypes)]
pub fn table_project_types() -> Result<JsValue, JsValue> {
    super::to_js(&PROJECT_TYPES)
}

/// `CONTRACTS` as a plain JS array of plain objects.
#[wasm_bindgen(js_name = tableContracts)]
pub fn table_contracts() -> Result<JsValue, JsValue> {
    super::to_js(&CONTRACTS[..])
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn nine_contracts_with_unique_ids() {
        assert_eq!(CONTRACTS.len(), 9);
        let ids: HashSet<_> = CONTRACTS.iter().map(|c| c.id).collect();
        assert_eq!(ids.len(), 9);
    }

    #[test]
    fn stage_types_are_project_types() {
        let types = [SCRAPING, CLEANING, MODELING, GAME_DEV];
        for c in &CONTRACTS {
            assert!(!c.stages.is_empty(), "{}", c.id);
            for s in c.stages {
                assert!(types.contains(&s.kind), "{}", c.id);
            }
        }
    }

    #[test]
    fn fashion_trends_row() {
        let c = &CONTRACTS[1];
        assert_eq!(c.id, "fashion_trends");
        assert_eq!(c.reward, 3800);
        assert_eq!(c.xp_reward.0, &[("statistics", 60), ("python", 55)]);
        let req = c.requirements.as_ref().unwrap();
        assert_eq!((req.stat, req.value), (Some("reputation"), Some(200)));
        assert_eq!(c.stages[1].hardware_req, Some("gpu_gtx1650"));
        assert_eq!(CONTRACTS[2].ethics, Some(-20));
    }
}
