//! Tables from `src/js/data/tycoonData.js` (data tier): `OFFICES`, the office spaces,
//! and `STAFF_TYPES`, the hireable staff. Only the project manager and sales rep have
//! a `bonus`, each with a different single key, so `bonus` and its keys are `Option`s
//! that are left out when absent.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One office space. Fields are in the JS key order.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Office {
    pub id: &'static str,
    pub name: &'static str,
    pub icon: &'static str,
    pub price: f64,
    pub capacity: f64,
    pub client_bonus: f64,
    pub description: &'static str,
    pub background: &'static str,
}

/// A staff type's `bonus` object; each row has exactly one of these keys.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StaffBonus {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_satisfaction: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_leads_per_day: Option<f64>,
}

/// One staff type. Fields are in the JS key order. `baseSalary` is a daily rate.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StaffType {
    pub id: &'static str,
    pub name: &'static str,
    pub icon: &'static str,
    pub base_salary: f64,
    pub efficiency: f64,
    pub description: &'static str,
    pub skills: &'static [&'static str],
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bonus: Option<StaffBonus>,
}

/// `OFFICES`, in the original order.
pub static OFFICES: [Office; 6] = [
    Office {
        id: "bedroom",
        name: "Bedroom Corner",
        icon: "▫",
        price: 0.0,
        capacity: 1.0,
        client_bonus: 0.0,
        description: "Working from your bedroom. Humble beginnings.",
        background: "linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)",
    },
    Office {
        id: "home_office",
        name: "Home Office",
        icon: "⌂",
        price: 2000.0,
        capacity: 1.0,
        client_bonus: 0.1,
        description: "A dedicated room for work. Much better!",
        background: "linear-gradient(180deg, #1e3a5f 0%, #0d2137 100%)",
    },
    Office {
        id: "coworking",
        name: "Co-working Space",
        icon: "▤",
        price: 5000.0,
        capacity: 2.0,
        client_bonus: 0.2,
        description: "A desk at a co-working space. Network with others!",
        background: "linear-gradient(180deg, #2d3436 0%, #000000 100%)",
    },
    Office {
        id: "small_office",
        name: "Small Office",
        icon: "▥",
        price: 15000.0,
        capacity: 4.0,
        client_bonus: 0.35,
        description: "Your first real office! Room for a small team.",
        background: "linear-gradient(180deg, #1a1a3e 0%, #2d1b4e 100%)",
    },
    Office {
        id: "office_floor",
        name: "Office Floor",
        icon: "▦",
        price: 50000.0,
        capacity: 10.0,
        client_bonus: 0.5,
        description: "A whole floor in a commercial building.",
        background: "linear-gradient(180deg, #0f2027 0%, #203a43 100%)",
    },
    Office {
        id: "headquarters",
        name: "Company HQ",
        icon: "◆",
        price: 200000.0,
        capacity: 25.0,
        client_bonus: 0.75,
        description: "Your own building. You've made it!",
        background: "linear-gradient(180deg, #141e30 0%, #243b55 100%)",
    },
];

/// `STAFF_TYPES`, in the original order.
pub static STAFF_TYPES: [StaffType; 7] = [
    StaffType {
        id: "intern",
        name: "Intern",
        icon: "",
        base_salary: 50.0,
        efficiency: 0.5,
        description: "Eager to learn, needs supervision",
        skills: &["data_entry"],
        bonus: None,
    },
    StaffType {
        id: "junior_analyst",
        name: "Junior Analyst",
        icon: "",
        base_salary: 150.0,
        efficiency: 0.8,
        description: "Can handle basic charts independently",
        skills: &["data_entry", "basic_charts"],
        bonus: None,
    },
    StaffType {
        id: "analyst",
        name: "Data Analyst",
        icon: "",
        base_salary: 300.0,
        efficiency: 1.0,
        description: "Solid all-around performer",
        skills: &["data_entry", "basic_charts", "advanced_charts"],
        bonus: None,
    },
    StaffType {
        id: "senior_analyst",
        name: "Senior Analyst",
        icon: "",
        base_salary: 500.0,
        efficiency: 1.5,
        description: "Expert-level work, can mentor others",
        skills: &["data_entry", "basic_charts", "advanced_charts", "mentoring"],
        bonus: None,
    },
    StaffType {
        id: "data_scientist",
        name: "Data Scientist",
        icon: "",
        base_salary: 800.0,
        efficiency: 2.0,
        description: "ML, statistics, the works",
        skills: &["data_entry", "basic_charts", "advanced_charts", "ml", "stats"],
        bonus: None,
    },
    StaffType {
        id: "project_manager",
        name: "Project Manager",
        icon: "",
        base_salary: 400.0,
        efficiency: 0.0,
        description: "Manages client relationships, +20% client satisfaction",
        skills: &["client_management"],
        bonus: Some(StaffBonus {
            client_satisfaction: Some(0.2),
            client_leads_per_day: None,
        }),
    },
    StaffType {
        id: "sales",
        name: "Sales Rep",
        icon: "",
        base_salary: 350.0,
        efficiency: 0.0,
        description: "+1 client lead per day",
        skills: &["sales"],
        bonus: Some(StaffBonus {
            client_satisfaction: None,
            client_leads_per_day: Some(1.0),
        }),
    },
];

#[wasm_bindgen(js_name = tableOffices)]
pub fn table_offices() -> Result<JsValue, JsValue> {
    super::to_js(&OFFICES)
}

#[wasm_bindgen(js_name = tableStaffTypes)]
pub fn table_staff_types() -> Result<JsValue, JsValue> {
    super::to_js(&STAFF_TYPES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn counts_and_unique_ids() {
        assert_eq!(OFFICES.len(), 6);
        assert_eq!(STAFF_TYPES.len(), 7);
        let offices: HashSet<_> = OFFICES.iter().map(|o| o.id).collect();
        assert_eq!(offices.len(), OFFICES.len());
        let staff: HashSet<_> = STAFF_TYPES.iter().map(|s| s.id).collect();
        assert_eq!(staff.len(), STAFF_TYPES.len());
    }

    #[test]
    fn known_rows() {
        let hq = OFFICES.iter().find(|o| o.id == "headquarters").unwrap();
        assert_eq!(hq.price, 200000.0);
        assert_eq!(hq.capacity, 25.0);
        assert_eq!(hq.client_bonus, 0.75);
        let sales = STAFF_TYPES.iter().find(|s| s.id == "sales").unwrap();
        assert_eq!(sales.skills, ["sales"]);
        let bonus = sales.bonus.as_ref().unwrap();
        assert_eq!(bonus.client_leads_per_day, Some(1.0));
        assert_eq!(bonus.client_satisfaction, None);
    }

    #[test]
    fn only_manager_and_sales_have_bonus() {
        let with: Vec<_> = STAFF_TYPES.iter().filter(|s| s.bonus.is_some()).map(|s| s.id).collect();
        assert_eq!(with, ["project_manager", "sales"]);
    }
}
