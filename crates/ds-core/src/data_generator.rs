//! Procedural business data for visualization tasks, as JSON strings.
//! Port of the old C++ core's `data_generator.cpp`; seeded runs give the
//! same output as the C++ (same mt19937 and libstdc++ distributions).

use crate::std_random::{Mt19937, entropy_seed};
use std::fmt::Write;

/// `generate_random_data_json` caps the point count here.
pub const MAX_RANDOM_POINTS: i32 = 10_000;

pub struct DataGenerator {
    rng: Mt19937,
}

impl Default for DataGenerator {
    fn default() -> Self {
        Self::new()
    }
}

fn labels_json(labels: impl IntoIterator<Item = String>) -> String {
    labels
        .into_iter()
        .map(|l| format!("\"{l}\""))
        .collect::<Vec<_>>()
        .join(",")
}

fn values_json(values: &[i32]) -> String {
    let mut s = String::new();
    for (i, v) in values.iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        let _ = write!(s, "{v}");
    }
    s
}

fn dataset_json(labels: &str, name: &str, values: &[i32]) -> String {
    format!(
        "{{\"labels\":[{labels}],\"datasets\":{{\"{name}\":[{}]}}}}",
        values_json(values)
    )
}

impl DataGenerator {
    /// Seeded from platform randomness, like `std::random_device`.
    pub fn new() -> Self {
        Self::with_seed(entropy_seed())
    }

    pub fn with_seed(seed: u32) -> Self {
        Self {
            rng: Mt19937::new(seed),
        }
    }

    fn random_range(&mut self, min: i32, max: i32) -> i32 {
        let (lo, hi) = if min > max { (max, min) } else { (min, max) };
        self.rng.uniform_int(lo, hi)
    }

    fn trend_data(&mut self, length: usize, base_value: i32, growth: f64) -> Vec<i32> {
        let mut value = f64::from(base_value);
        (0..length)
            .map(|_| {
                value = value * (1.0 + growth) + f64::from(self.random_range(-10, 20));
                // std::max(0.0, value), then truncation toward zero
                (if 0.0 < value { value } else { 0.0 }) as i32
            })
            .collect()
    }

    fn seasonal_data(&mut self, length: usize, base_value: i32, amplitude: f64) -> Vec<i32> {
        (0..length)
            .map(|i| {
                let seasonal = ((i as f64 / length as f64) * std::f64::consts::PI * 2.0).sin() * amplitude;
                let value = base_value + (f64::from(base_value) * seasonal) as i32 + self.random_range(-50, 50);
                value.max(0)
            })
            .collect()
    }

    pub fn quarterly_sales_json(&mut self) -> String {
        let base = self.random_range(80_000, 150_000);
        let revenue: Vec<i32> = (0..4)
            .map(|i| {
                let growth = 1.0 + (f64::from(i) * 0.05) + self.rng.uniform_real(0.0, 0.1);
                (f64::from(base) * growth) as i32
            })
            .collect();
        dataset_json(r#""Q1 2024","Q2 2024","Q3 2024","Q4 2024""#, "Revenue", &revenue)
    }

    pub fn monthly_revenue_json(&mut self) -> String {
        const MONTHS: [&str; 12] = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];
        let base = self.random_range(50_000, 100_000);
        let data = self.seasonal_data(12, base, 0.2);
        dataset_json(&labels_json(MONTHS.map(String::from)), "Revenue", &data)
    }

    pub fn product_comparison_json(&mut self) -> String {
        let labels = labels_json(["A", "B", "C", "D", "E"].map(|p| format!("Product {p}")));
        let sales: Vec<i32> = (0..5).map(|_| self.random_range(5000, 50_000)).collect();
        dataset_json(&labels, "Sales", &sales)
    }

    /// Five percentages, each in [10, 40], summing to exactly 100 (#82).
    pub fn category_breakdown_json(&mut self) -> String {
        const COUNT: i32 = 5;
        const MIN_PCT: i32 = 10;
        const MAX_PCT: i32 = 40;
        let labels = labels_json(["Electronics", "Clothing", "Food", "Home & Garden", "Sports"].map(String::from));
        let mut remaining = 100;
        let mut values = Vec::with_capacity(COUNT as usize);
        for i in 0..COUNT {
            let left = COUNT - 1 - i;
            let val = if left == 0 {
                remaining
            } else {
                let lo = MIN_PCT.max(remaining - MAX_PCT * left);
                let hi = MAX_PCT.min(remaining - MIN_PCT * left);
                self.random_range(lo, hi)
            };
            remaining -= val;
            values.push(val);
        }
        dataset_json(&labels, "Percentage", &values)
    }

    pub fn trend_analysis_json(&mut self) -> String {
        let labels = labels_json((1..=12).map(|i| format!("Week {i}")));
        let base = self.random_range(1000, 5000);
        let data = self.trend_data(12, base, 0.05);
        dataset_json(&labels, "Users", &data)
    }

    /// `num_points` is clamped to [0, MAX_RANDOM_POINTS]; min/max are
    /// swapped if given in the wrong order (#208).
    pub fn random_data_json(&mut self, num_points: i32, min_val: i32, max_val: i32) -> String {
        let n = num_points.clamp(0, MAX_RANDOM_POINTS);
        let (lo, hi) = if min_val > max_val {
            (max_val, min_val)
        } else {
            (min_val, max_val)
        };
        let labels = labels_json((1..=n).map(|i| format!("Point {i}")));
        let values: Vec<i32> = (0..n).map(|_| self.random_range(lo, hi)).collect();
        dataset_json(&labels, "Value", &values)
    }
}

#[cfg(test)]
mod tests {
    //! Ported from test/cpp/data_generator_test.cpp (and json_helpers.h).
    use super::*;

    fn array_body<'a>(json: &'a str, key: &str) -> &'a str {
        let needle = format!("\"{key}\":[");
        let Some(start) = json.find(&needle).map(|s| s + needle.len()) else {
            return "";
        };
        let end = start + json[start..].find(']').unwrap();
        &json[start..end]
    }

    fn numbers(json: &str, key: &str) -> Vec<i64> {
        array_body(json, key)
            .split(',')
            .filter(|s| !s.is_empty())
            .map(|s| s.parse().unwrap())
            .collect()
    }

    fn labels(json: &str) -> Vec<String> {
        array_body(json, "labels")
            .split('"')
            .skip(1)
            .step_by(2)
            .map(String::from)
            .collect()
    }

    #[test]
    fn quarterly_sales_shape_and_bounds() {
        let mut g = DataGenerator::new();
        for _ in 0..200 {
            let json = g.quarterly_sales_json();
            assert_eq!(labels(&json), ["Q1 2024", "Q2 2024", "Q3 2024", "Q4 2024"]);
            let revenue = numbers(&json, "Revenue");
            assert_eq!(revenue.len(), 4);
            for (i, r) in revenue.iter().enumerate() {
                let i = i as f64;
                assert!(*r >= (80_000.0 * (1.0 + i * 0.05)) as i64 - 1);
                assert!(*r <= (150_000.0 * (1.1 + i * 0.05)) as i64 + 1);
            }
        }
    }

    #[test]
    fn monthly_revenue() {
        let mut g = DataGenerator::new();
        let months = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];
        for _ in 0..200 {
            let json = g.monthly_revenue_json();
            assert_eq!(labels(&json), months);
            let values = numbers(&json, "Revenue");
            assert_eq!(values.len(), 12);
            assert!(values.iter().all(|v| *v >= 0));
        }
    }

    #[test]
    fn product_comparison() {
        let mut g = DataGenerator::new();
        for _ in 0..200 {
            let json = g.product_comparison_json();
            assert_eq!(
                labels(&json),
                ["Product A", "Product B", "Product C", "Product D", "Product E"]
            );
            let sales = numbers(&json, "Sales");
            assert_eq!(sales.len(), 5);
            assert!(sales.iter().all(|v| (5000..=50_000).contains(v)));
        }
    }

    #[test]
    fn category_breakdown_sums_to_100_each_10_to_40_82() {
        let mut g = DataGenerator::new();
        for _ in 0..5000 {
            let pct = numbers(&g.category_breakdown_json(), "Percentage");
            assert_eq!(pct.len(), 5);
            assert_eq!(pct.iter().sum::<i64>(), 100);
            assert!(pct.iter().all(|v| (10..=40).contains(v)));
        }
        assert_eq!(
            labels(&g.category_breakdown_json()),
            ["Electronics", "Clothing", "Food", "Home & Garden", "Sports"]
        );
    }

    #[test]
    fn trend_analysis() {
        let mut g = DataGenerator::new();
        for _ in 0..200 {
            let json = g.trend_analysis_json();
            let l = labels(&json);
            assert_eq!(l.len(), 12);
            assert_eq!(l.first().unwrap(), "Week 1");
            assert_eq!(l.last().unwrap(), "Week 12");
            assert!(numbers(&json, "Users").iter().all(|v| *v >= 0));
        }
    }

    #[test]
    fn random_data_range_and_labels() {
        let mut g = DataGenerator::new();
        let json = g.random_data_json(5, 10, 20);
        assert_eq!(labels(&json), ["Point 1", "Point 2", "Point 3", "Point 4", "Point 5"]);
        for _ in 0..200 {
            assert!(
                numbers(&g.random_data_json(8, 10, 20), "Value")
                    .iter()
                    .all(|v| (10..=20).contains(v))
            );
        }
        assert_eq!(g.random_data_json(0, 1, 2), r#"{"labels":[],"datasets":{"Value":[]}}"#);
        assert_eq!(numbers(&g.random_data_json(3, 7, 7), "Value"), [7, 7, 7]);
    }

    #[test]
    fn random_data_sanitizes_js_input_208() {
        let mut g = DataGenerator::new();
        for _ in 0..200 {
            assert!(
                numbers(&g.random_data_json(4, 20, 10), "Value")
                    .iter()
                    .all(|v| (10..=20).contains(v))
            );
        }
        assert!(labels(&g.random_data_json(-5, 1, 2)).is_empty());
        assert_eq!(
            numbers(&g.random_data_json(MAX_RANDOM_POINTS + 50, 1, 2), "Value").len(),
            MAX_RANDOM_POINTS as usize
        );
    }
}
