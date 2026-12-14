//! Table from `src/js/data/shopItems.js` (data tier): `SHOP_ITEMS`, the purchasable
//! tools, perks and software. Rows carry exactly one of `toolId`, `perkId` or
//! `softwareId`, in the same key position, so those are `Option`s that are left out
//! when absent.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One shop item. Fields are in the JS key order.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShopItem {
    pub id: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub category: &'static str,
    #[serde(rename = "type")]
    pub kind: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tool_id: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub perk_id: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub software_id: Option<&'static str>,
    pub icon: &'static str,
    pub price: f64,
}

/// `SHOP_ITEMS`, in the original order.
pub static SHOP_ITEMS: [ShopItem; 17] = [
    ShopItem {
        id: "tool_data_filter",
        name: "Data Filter",
        description: "Filter data before visualization",
        category: "tools",
        kind: "tool",
        tool_id: Some("data_filter"),
        perk_id: None,
        software_id: None,
        icon: "",
        price: 300.0,
    },
    ShopItem {
        id: "tool_data_sort",
        name: "Advanced Sort",
        description: "Sort data by any column",
        category: "tools",
        kind: "tool",
        tool_id: Some("data_sort"),
        perk_id: None,
        software_id: None,
        icon: "",
        price: 250.0,
    },
    ShopItem {
        id: "tool_aggregation",
        name: "Data Aggregation",
        description: "Combine and summarize data points",
        category: "tools",
        kind: "tool",
        tool_id: Some("aggregation"),
        perk_id: None,
        software_id: None,
        icon: "",
        price: 600.0,
    },
    ShopItem {
        id: "tool_annotations",
        name: "Chart Annotations",
        description: "Add notes and callouts to charts",
        category: "tools",
        kind: "tool",
        tool_id: Some("annotations"),
        perk_id: None,
        software_id: None,
        icon: "",
        price: 400.0,
    },
    ShopItem {
        id: "tool_export",
        name: "High-Res Export",
        description: "Export charts in various formats",
        category: "tools",
        kind: "tool",
        tool_id: Some("export"),
        perk_id: None,
        software_id: None,
        icon: "",
        price: 350.0,
    },
    ShopItem {
        id: "perk_time_bonus",
        name: "Time Extension",
        description: "+30 seconds on all tasks",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("time_bonus"),
        software_id: None,
        icon: "⏱",
        price: 700.0,
    },
    ShopItem {
        id: "perk_boss_favor",
        name: "Office Coffee",
        description: "Bosses are 10% more lenient",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("boss_favor"),
        software_id: None,
        icon: "/assets/icons/items/coffee.png",
        price: 500.0,
    },
    ShopItem {
        id: "perk_bonus_multiplier",
        name: "Negotiation Skills",
        description: "+15% money from all tasks",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("bonus_multiplier"),
        software_id: None,
        icon: "/assets/icons/ui/money.png",
        price: 1000.0,
    },
    ShopItem {
        id: "perk_rep_boost",
        name: "Networking",
        description: "+20% reputation from tasks",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("rep_boost"),
        software_id: None,
        icon: "",
        price: 800.0,
    },
    ShopItem {
        id: "perk_second_chance",
        name: "Second Chance",
        description: "Retry one task per day",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("second_chance"),
        software_id: None,
        icon: "",
        price: 1500.0,
    },
    ShopItem {
        id: "perk_bargain_hunter",
        name: "Coupon Clipper",
        description: "10% off everything else in the shop",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("bargain_hunter"),
        software_id: None,
        icon: "",
        price: 450.0,
    },
    ShopItem {
        id: "perk_insight",
        name: "Data Insight",
        description: "See hints for optimal chart type",
        category: "perks",
        kind: "perk",
        tool_id: None,
        perk_id: Some("insight"),
        software_id: None,
        icon: "",
        price: 600.0,
    },
    ShopItem {
        id: "soft_ide_pro",
        name: "IDE Pro License",
        description: "Reduced bugs, faster coding. Essential.",
        category: "software",
        kind: "software",
        tool_id: None,
        perk_id: None,
        software_id: Some("ide_pro"),
        icon: "/downloaded_assets/icons/items/generated_low_poly_computer_0005.png",
        price: 250.0,
    },
    ShopItem {
        id: "soft_automl",
        name: "AutoML Suite",
        description: "Automate model selection. +Speed.",
        category: "software",
        kind: "software",
        tool_id: None,
        perk_id: None,
        software_id: Some("automl"),
        icon: "/downloaded_assets/icons/items/generated_low_poly_computer_0159.png",
        price: 800.0,
    },
    ShopItem {
        id: "soft_cloud_basic",
        name: "Cloud Compute Credits",
        description: "Offload training to the cloud.",
        category: "software",
        kind: "software",
        tool_id: None,
        perk_id: None,
        software_id: Some("cloud_basic"),
        icon: "/downloaded_assets/icons/items/generated_low_poly_computer_0173.png",
        price: 400.0,
    },
    ShopItem {
        id: "soft_enterprise_db",
        name: "Enterprise DB License",
        description: "Handle massive datasets with ease.",
        category: "software",
        kind: "software",
        tool_id: None,
        perk_id: None,
        software_id: Some("ent_db"),
        icon: "/downloaded_assets/icons/items/generated_low_poly_computer_0012.png",
        price: 1200.0,
    },
    ShopItem {
        id: "soft_neural_arch",
        name: "Neural Architecture Search",
        description: "AI designing AI. The future.",
        category: "software",
        kind: "software",
        tool_id: None,
        perk_id: None,
        software_id: Some("nas_tool"),
        icon: "/downloaded_assets/icons/items/generated_low_poly_computer_0166.png",
        price: 2500.0,
    },
];

#[wasm_bindgen(js_name = tableShopItems)]
pub fn table_shop_items() -> Result<JsValue, JsValue> {
    super::to_js(&SHOP_ITEMS)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn counts_and_unique_ids() {
        assert_eq!(SHOP_ITEMS.len(), 17);
        let ids: HashSet<_> = SHOP_ITEMS.iter().map(|i| i.id).collect();
        assert_eq!(ids.len(), SHOP_ITEMS.len());
    }

    #[test]
    fn exactly_one_item_id_per_row() {
        for item in &SHOP_ITEMS {
            let n = [item.tool_id, item.perk_id, item.software_id]
                .iter()
                .filter(|v| v.is_some())
                .count();
            assert_eq!(n, 1, "{}", item.id);
        }
    }

    #[test]
    fn known_row() {
        let item = SHOP_ITEMS.iter().find(|i| i.id == "perk_boss_favor").unwrap();
        assert_eq!(item.name, "Office Coffee");
        assert_eq!(item.perk_id, Some("boss_favor"));
        assert_eq!(item.icon, "/assets/icons/items/coffee.png");
        assert_eq!(item.price, 500.0);
    }
}
