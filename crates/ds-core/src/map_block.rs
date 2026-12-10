//! Block rules (src/js/game/MapBlockSystem.js). A block's centre is its top-left corner plus
//! half its size, rounded down. A block fits a requirement when both its width and height reach
//! the minimum. JS keeps the flood fill over roads, visited cells and zone lookups, the
//! availability and sorting order, and the block records.

/// Centre offset of a block from its top-left corner: floor(size / 2) on each axis.
pub fn block_center(min: f64, size: f64) -> f64 {
    min + (size / 2.0).floor()
}

/// Whether a block of width x height is at least min_width x min_height.
pub fn block_fits(width: f64, height: f64, min_width: f64, min_height: f64) -> bool {
    width >= min_width && height >= min_height
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centre_rounds_down_on_each_axis() {
        assert_eq!(block_center(4.0, 5.0), 6.0);
        assert_eq!(block_center(4.0, 4.0), 6.0);
        assert_eq!(block_center(0.0, 1.0), 0.0);
    }

    #[test]
    fn fit_is_inclusive_on_both_axes() {
        assert!(block_fits(3.0, 2.0, 3.0, 2.0));
        assert!(!block_fits(2.0, 5.0, 3.0, 2.0));
        assert!(!block_fits(5.0, 1.0, 3.0, 2.0));
        assert!(!block_fits(f64::NAN, 2.0, 1.0, 1.0));
    }
}
