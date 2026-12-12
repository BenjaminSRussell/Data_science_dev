//! Road shape rules (src/js/game/MapRoadSystem.js). A road of `width` tiles covers exactly
//! `width` cells across its centre line, offset from -floor((w-1)/2) up to the rest. An
//! intersection is classed by how many of its four arms reach past the crossing point: 0 or 1
//! is a dead end, 3 a T-junction, otherwise 4-way. JS keeps the road network, the cell map and
//! the min/max ordering of the road ends.

/// Cross-axis offsets for a road of `width` tiles (width already floored and at least 1).
pub fn width_offsets(width: f64) -> Vec<f64> {
    let w = width.max(1.0);
    let before = ((w - 1.0) / 2.0).floor();
    let mut out = Vec::new();
    let mut o = -before;
    while o < w - before {
        out.push(o + 0.0); // +0.0 normalises -0
        o += 1.0;
    }
    out
}

/// Intersection class from the ordered extents of the two roads and the crossing point.
/// hx0..hx1 is the horizontal road's x span at row hy; vy0..vy1 the vertical road's y span at column vx.
pub fn intersection_type(hx0: f64, hx1: f64, hy: f64, vx: f64, vy0: f64, vy1: f64) -> &'static str {
    let mut arms = 0;
    if hx0 < vx {
        arms += 1;
    }
    if hx1 > vx {
        arms += 1;
    }
    if vy0 < hy {
        arms += 1;
    }
    if vy1 > hy {
        arms += 1;
    }
    if arms <= 1 {
        "dead-end"
    } else if arms == 3 {
        "T-junction"
    } else {
        "4-way"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn offsets_cover_exactly_width_cells() {
        assert_eq!(width_offsets(1.0), vec![0.0]);
        assert_eq!(width_offsets(2.0), vec![0.0, 1.0]);
        assert_eq!(width_offsets(3.0), vec![-1.0, 0.0, 1.0]);
        assert_eq!(width_offsets(4.0), vec![-1.0, 0.0, 1.0, 2.0]);
    }

    #[test]
    fn intersection_classes() {
        // Horizontal x 0..9 at y=5; vertical crosses at x=4 spanning 0..9: four arms.
        assert_eq!(intersection_type(0.0, 9.0, 5.0, 4.0, 0.0, 9.0), "4-way");
        // Vertical starts at the crossing row: three arms.
        assert_eq!(intersection_type(0.0, 9.0, 5.0, 4.0, 5.0, 9.0), "T-junction");
        // Horizontal ends at the crossing, vertical runs one way: one arm.
        assert_eq!(intersection_type(4.0, 4.0, 5.0, 4.0, 5.0, 9.0), "dead-end");
    }
}
