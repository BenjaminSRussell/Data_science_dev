//! Zone rectangle tests (src/js/game/MapZoneSystem.js isInZone and getZonesInRect). Bounds are
//! inclusive grid cells. The comparisons mirror the JS expressions exactly, so NaN fails
//! point containment and never excludes a rectangle from overlap, as in JS.

/// Whether (x, y) lies inside the inclusive bounds [min_x..max_x] x [min_y..max_y].
pub fn point_in_bounds(x: f64, y: f64, min_x: f64, max_x: f64, min_y: f64, max_y: f64) -> bool {
    x >= min_x && x <= max_x && y >= min_y && y <= max_y
}

/// Inclusive grid-cell bounds [min_x..max_x] x [min_y..max_y].
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Bounds {
    pub min_x: f64,
    pub max_x: f64,
    pub min_y: f64,
    pub max_y: f64,
}

/// Whether the inclusive rectangles `a` and `b` overlap. Written as the negated JS test.
pub fn rects_overlap(a: Bounds, b: Bounds) -> bool {
    !(a.max_x < b.min_x || a.min_x > b.max_x || a.max_y < b.min_y || a.min_y > b.max_y)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn b(min_x: f64, max_x: f64, min_y: f64, max_y: f64) -> Bounds {
        Bounds {
            min_x,
            max_x,
            min_y,
            max_y,
        }
    }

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
        assert!(rects_overlap(b(0.0, 4.0, 0.0, 4.0), b(4.0, 8.0, 0.0, 4.0)));
        assert!(!rects_overlap(b(0.0, 3.0, 0.0, 4.0), b(4.0, 8.0, 0.0, 4.0)));
    }

    #[test]
    fn nan_rectangle_is_not_excluded() {
        assert!(rects_overlap(b(f64::NAN, f64::NAN, 0.0, 4.0), b(0.0, 4.0, 0.0, 4.0)));
    }
}
