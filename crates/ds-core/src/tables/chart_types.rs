//! Table from `src/js/data/chartTypes.js` (data tier): `CHART_TYPES`.
//! All rows have the same shape. Every icon is an empty string except bubble's.

use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
pub struct ChartType {
    pub id: &'static str,
    pub name: &'static str,
    pub icon: &'static str,
    pub description: &'static str,
}

const fn row(id: &'static str, name: &'static str, icon: &'static str, description: &'static str) -> ChartType {
    ChartType {
        id,
        name,
        icon,
        description,
    }
}

pub static CHART_TYPES: [ChartType; 9] = [
    row("bar", "Bar Chart", "", "Compare values across categories"),
    row("line", "Line Chart", "", "Show trends over time"),
    row("pie", "Pie Chart", "", "Show proportions of a whole"),
    row("scatter", "Scatter Plot", "", "Show relationships between variables"),
    row("doughnut", "Donut Chart", "", "Proportions with center space"),
    row("radar", "Radar Chart", "", "Compare multiple variables"),
    row("area", "Area Chart", "", "Show volume over time"),
    row("bubble", "Bubble Chart", "\u{2B55}", "Three-dimensional comparisons"),
    row("polarArea", "Polar Area", "", "Radial proportional chart"),
];

#[wasm_bindgen(js_name = tableChartTypes)]
pub fn table_chart_types() -> Result<JsValue, JsValue> {
    super::to_js(&CHART_TYPES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn count_and_unique_ids() {
        assert_eq!(CHART_TYPES.len(), 9);
        let ids: HashSet<_> = CHART_TYPES.iter().map(|c| c.id).collect();
        assert_eq!(ids.len(), 9);
    }

    #[test]
    fn known_rows() {
        let bubble = &CHART_TYPES[7];
        assert_eq!(bubble.id, "bubble");
        assert_eq!(bubble.icon, "\u{2B55}");
        assert_eq!(CHART_TYPES[8].id, "polarArea");
        for c in &CHART_TYPES {
            assert_eq!(c.icon.is_empty(), c.id != "bubble", "{}", c.id);
        }
    }
}
