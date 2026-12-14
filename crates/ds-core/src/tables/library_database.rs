//! Tables from `src/js/game/LibraryDatabase.js` (data tier): `LIBRARY_CONTENT`
//! and `CATEGORIES`. Both are plain literals, so the whole file moves.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One learnable library, keys in the JS order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Library {
    pub id: &'static str,
    pub name: &'static str,
    pub category: &'static str,
    pub description: &'static str,
    pub real_world_use: &'static str,
    pub game_effect: &'static str,
    pub cost: u32,
    pub req_level: u32,
}

/// `LIBRARY_CONTENT`.
pub const LIBRARY_CONTENT: [Library; 7] = [
    Library {
        id: "lib_soup",
        name: "BeautifulSoup",
        category: "scraping",
        description: "A Python package for parsing HTML and XML documents.",
        real_world_use: "Used for extracting data from static web pages.",
        game_effect: "Scraping Speed +10% for Static Sites",
        cost: 100,
        req_level: 1,
    },
    Library {
        id: "lib_selenium",
        name: "Selenium",
        category: "scraping",
        description: "A portable framework for testing web applications.",
        real_world_use: "Used for scraping dynamic, JavaScript-heavy websites.",
        game_effect: "Unlocks \"Dynamic Scraper\" Contracts",
        cost: 300,
        req_level: 2,
    },
    Library {
        id: "lib_pandas",
        name: "Pandas",
        category: "cleaning",
        description: "Fast, flexible, and expressive data structures.",
        real_world_use: "The gold standard for data manipulation and analysis in Python.",
        game_effect: "Data Cleaning Efficiency +20%",
        cost: 200,
        req_level: 1,
    },
    Library {
        id: "lib_regex",
        name: "RegEx (Regular Expressions)",
        category: "cleaning",
        description: "A sequence of characters that specifies a search pattern.",
        real_world_use: "Essential for pattern matching and string cleaning.",
        game_effect: "Reduces \"Bug\" chance in Cleaning Stage by 50%",
        cost: 150,
        req_level: 1,
    },
    Library {
        id: "lib_sklearn",
        name: "Scikit-Learn",
        category: "modeling",
        description: "Simple and efficient tools for predictive data analysis.",
        real_world_use: "Standard library for classical machine learning algorithms.",
        game_effect: "Unlocks Basic ML Contracts (Regression, Classification)",
        cost: 400,
        req_level: 3,
    },
    Library {
        id: "lib_tensorflow",
        name: "TensorFlow",
        category: "ai",
        description: "An end-to-end open source platform for machine learning.",
        real_world_use: "Used for building deep neural networks and complex AI models.",
        game_effect: "AI Companion Training Effectiveness +50%",
        cost: 1000,
        req_level: 5,
    },
    Library {
        id: "lib_pytorch",
        name: "PyTorch",
        category: "ai",
        description: "An open source machine learning framework based on the Torch library.",
        real_world_use: "Favored by researchers for its flexibility and dynamic computation graph.",
        game_effect: "AI Creativity +2",
        cost: 1200,
        req_level: 5,
    },
];

/// `CATEGORIES`: category id to its plain label.
#[derive(Serialize)]
pub struct Categories {
    pub scraping: &'static str,
    pub cleaning: &'static str,
    pub modeling: &'static str,
    pub ai: &'static str,
}

/// `CATEGORIES`.
pub const CATEGORIES: Categories = Categories {
    scraping: "Scraping",
    cleaning: "Cleaning",
    modeling: "Modeling",
    ai: "AI",
};

/// `LIBRARY_CONTENT` as a plain JS array of plain objects.
#[wasm_bindgen(js_name = tableLibraryContent)]
pub fn table_library_content() -> Result<JsValue, JsValue> {
    super::to_js(&LIBRARY_CONTENT[..])
}

/// `CATEGORIES` as a plain JS object.
#[wasm_bindgen(js_name = tableLibraryCategories)]
pub fn table_library_categories() -> Result<JsValue, JsValue> {
    super::to_js(&CATEGORIES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn seven_libraries_with_unique_ids() {
        assert_eq!(LIBRARY_CONTENT.len(), 7);
        let ids: HashSet<_> = LIBRARY_CONTENT.iter().map(|l| l.id).collect();
        assert_eq!(ids.len(), 7);
    }

    #[test]
    fn every_category_has_a_label() {
        for lib in &LIBRARY_CONTENT {
            assert!(
                matches!(lib.category, "scraping" | "cleaning" | "modeling" | "ai"),
                "{}",
                lib.id
            );
        }
    }

    #[test]
    fn selenium_row() {
        let s = &LIBRARY_CONTENT[1];
        assert_eq!(s.id, "lib_selenium");
        assert_eq!(s.game_effect, "Unlocks \"Dynamic Scraper\" Contracts");
        assert_eq!((s.cost, s.req_level), (300, 2));
        assert_eq!(CATEGORIES.ai, "AI");
    }
}
