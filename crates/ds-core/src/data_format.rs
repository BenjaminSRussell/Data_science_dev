//! Shared helpers for task data tables and charts.
//! Port of `src/js/utils/dataFormat.js`.

/// Column/series names that hold money. "sales" and "($)" were missing, so
/// Product Comparison's "Sales ($)" column was never formatted (#2429).
const CURRENCY_KEYWORDS: [&str; 10] = [
    "revenue", "expense", "profit", "money", "cost", "price", "salary", "budget", "sales", "($)",
];

/// True when a column or series name holds money.
pub fn is_currency_column(name: &str) -> bool {
    let n = name.to_lowercase();
    CURRENCY_KEYWORDS.iter().any(|k| n.contains(k))
}

/// Split `total` into integers proportional to `weights` that add up to
/// exactly `total` (largest remainder method) (#2427).
///
/// Weights must already be numbers; negative weights count as 0.
pub fn proportional_split(weights: &[f64], total: f64) -> Vec<f64> {
    // Math.max(0, x) in JS: NaN stays NaN, but the JS caller maps NaN to 0 first.
    let w: Vec<f64> = weights.iter().map(|&x| if x > 0.0 { x } else { 0.0 }).collect();
    if w.is_empty() {
        return Vec::new();
    }
    let sum: f64 = w.iter().sum();
    if sum == 0.0 {
        return proportional_split(&vec![1.0; w.len()], total);
    }
    let raw: Vec<f64> = w.iter().map(|x| (x / sum) * total).collect();
    let mut out: Vec<f64> = raw.iter().map(|x| x.floor()).collect();
    let mut left = total - out.iter().sum::<f64>();
    // Stable sort by descending remainder, like Array.prototype.sort.
    let mut order: Vec<(f64, usize)> = raw.iter().enumerate().map(|(i, x)| (x - x.floor(), i)).collect();
    order.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    let mut k = 0;
    while left > 0.0 {
        out[order[k].1] += 1.0;
        k = (k + 1) % order.len();
        left -= 1.0;
    }
    out
}

/// Random integers in `[min, max]` that add up to `total`, e.g. five category
/// shares of 10-40% summing to 100 (#1855, #960). Falls back to an even split
/// when the bounds can't be met. `rand` returns numbers in `[0, 1)`.
pub fn bounded_partition(n: usize, total: f64, min: f64, max: f64, mut rand: impl FnMut() -> f64) -> Vec<f64> {
    if n == 0 {
        return Vec::new();
    }
    let count = n as f64;
    if count * min > total || count * max < total {
        return proportional_split(&vec![1.0; n], total);
    }
    let mut out = vec![min; n];
    let mut left = total - count * min;
    while left > 0.0 {
        let open: Vec<usize> = (0..n).filter(|&i| out[i] < max).collect();
        let pick = (rand() * open.len() as f64).floor() as usize;
        out[open[pick.min(open.len() - 1)]] += 1.0;
        left -= 1.0;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn currency_columns() {
        assert!(is_currency_column("Sales ($)"));
        assert!(is_currency_column("Total REVENUE"));
        assert!(is_currency_column("x ($)"));
        assert!(!is_currency_column("Units"));
        assert!(!is_currency_column(""));
    }

    #[test]
    fn split_adds_up() {
        assert_eq!(proportional_split(&[1.0, 1.0, 1.0], 100.0), vec![34.0, 33.0, 33.0]);
        assert_eq!(proportional_split(&[0.0, 0.0], 10.0), vec![5.0, 5.0]);
        assert_eq!(proportional_split(&[-3.0, 1.0], 7.0), vec![0.0, 7.0]);
        assert!(proportional_split(&[], 100.0).is_empty());
        let s = proportional_split(&[0.2, 0.3, 0.5, 0.7], 1000.0);
        assert_eq!(s.iter().sum::<f64>(), 1000.0);
    }

    #[test]
    fn partition_within_bounds() {
        let mut seed = 7u32;
        let rand = move || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            f64::from(seed) / 4_294_967_296.0
        };
        let out = bounded_partition(5, 100.0, 10.0, 40.0, rand);
        assert_eq!(out.iter().sum::<f64>(), 100.0);
        assert!(out.iter().all(|&v| (10.0..=40.0).contains(&v)));
        assert_eq!(bounded_partition(3, 100.0, 50.0, 60.0, || 0.0), vec![34.0, 33.0, 33.0]);
        assert!(bounded_partition(0, 100.0, 0.0, 100.0, || 0.0).is_empty());
    }
}
