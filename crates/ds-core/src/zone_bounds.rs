//! Zone rectangle tests (src/js/game/MapZoneSystem.js isInZone and getZonesInRect). Bounds are
//! inclusive grid cells. The comparisons mirror the JS expressions exactly, so NaN fails
//! point containment and never excludes a rectangle from overlap, as in JS.

/// Whether (x, y) lies inside the inclusive bounds [min_x..max_x] x [min_y..max_y].
pub fn point_in_bounds(x: f64, y: f64, min_x: f64, max_x: f64, min_y: f64, max_y: f64) -> bool {
    x >= min_x && x <= max_x && y >= min_y && y <= max_y
}

/// Whether the inclusive rectangles [a_min_x..a_max_x] x [a_min_y..a_max_y] and
/// [min_x..max_x] x [min_y..max_y] overlap. Written as the negated JS test.
pub fn rects_overlap(
    a_min_x: f64,
    a_max_x: f64,
    a_min_y: f64,
    a_max_y: f64,
    min_x: f64,
    max_x: f64,
    min_y: f64,
    max_y: f64,
) -> bool {
    !(a_max_x < min_x || a_min_x > max_x || a_max_y < min_y || a_min_y > max_y)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn point_inside_and_on_edges() {
        assert!(point_in_bounds(2.0, 3.0, 0.0, 4.0, 1.0, 5.0));
        assert!(point_in_bounds(0.0, 1.0, 0.0, 4.0, 1.0, 5.0));
        assert!(point_in_bounds(4.0, 5.0, 0.0, 4.0, 1.0, 5.0));
    }

    #[test]
    fn point_outside_or_nan() {
        assert!(!point_in_bounds(5.0, 3.0, 0.0, 4.0, 1.0, 5.0));
        assert!(!point_in_bounds(f64::NAN, 3.0, 0.0, 4.0, 1.0, 5.0));
    }

    #[test]
    fn touching_rectangles_overlap_and_apart_do_not() {
        assert!(rects_overlap(0.0, 4.0, 0.0, 4.0, 4.0, 8.0, 0.0, 4.0));
        assert!(!rects_overlap(0.0, 3.0, 0.0, 4.0, 4.0, 8.0, 0.0, 4.0));
    }

    #[test]
    fn nan_rectangle_is_not_excluded() {
        assert!(rects_overlap(f64::NAN, f64::NAN, 0.0, 4.0, 0.0, 4.0, 0.0, 4.0));
    }
}
