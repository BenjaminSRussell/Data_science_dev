//! Quotron ticker rules (src/js/game/QuotronTicker.js): the gain/loss style of a
//! quote's change, the shown percentage, and the scroll position wrap. JS keeps
//! the DOM, the animation frames and the `toFixed(2)` formatting, and passes
//! `changePct` through `Number()` first, which matches the coercion of the
//! original `changePct >= 0` and `changePct * 100`.

/// Class, arrow and colour for a change. NaN is not `>= 0`, so it shows as a loss, as in JS.
pub fn change_style(change_pct: f64) -> (&'static str, &'static str, &'static str) {
    if change_pct >= 0.0 {
        ("positive", "\u{25B2}", "#00ff88")
    } else {
        ("negative", "\u{25BC}", "#ff4444")
    }
}

/// Unsigned change in percent (`Math.abs(changePct * 100)`), before `toFixed(2)`.
pub fn change_percent(change_pct: f64) -> f64 {
    (change_pct * 100.0).abs()
}

/// Scroll position after the wrap check: back to 0 once a full copy of the
/// items (half of `scroll_width`) has scrolled past.
pub fn wrap_scroll(position: f64, scroll_width: f64) -> f64 {
    if position >= scroll_width / 2.0 {
        0.0
    } else {
        position
    }
}

/// One animation step: advance by one pixel, then wrap.
pub fn step_scroll(position: f64, scroll_width: f64) -> f64 {
    wrap_scroll(position + 1.0, scroll_width)
}

// WASM exports, kept here rather than in wasm.rs so parallel ports do not conflict.
use wasm_bindgen::prelude::*;

/// `[class, arrow, colour]` for a numeric change.
#[wasm_bindgen(js_name = quotronChangeStyle)]
pub fn quotron_change_style_js(change_pct: f64) -> Vec<String> {
    let (class, symbol, color) = change_style(change_pct);
    vec![class.to_string(), symbol.to_string(), color.to_string()]
}

#[wasm_bindgen(js_name = quotronChangePercent)]
pub fn quotron_change_percent_js(change_pct: f64) -> f64 {
    change_percent(change_pct)
}

#[wasm_bindgen(js_name = quotronWrapScroll)]
pub fn quotron_wrap_scroll_js(position: f64, scroll_width: f64) -> f64 {
    wrap_scroll(position, scroll_width)
}

#[wasm_bindgen(js_name = quotronStepScroll)]
pub fn quotron_step_scroll_js(position: f64, scroll_width: f64) -> f64 {
    step_scroll(position, scroll_width)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn style_by_sign() {
        assert_eq!(change_style(0.025).0, "positive");
        assert_eq!(change_style(0.0), ("positive", "\u{25B2}", "#00ff88"));
        assert_eq!(change_style(-0.0).0, "positive");
        assert_eq!(change_style(-0.012), ("negative", "\u{25BC}", "#ff4444"));
        assert_eq!(change_style(f64::NAN).0, "negative");
    }

    #[test]
    fn percent_is_unsigned() {
        assert_eq!(change_percent(-0.012), 1.2);
        assert_eq!(change_percent(0.025), 2.5);
        assert!(change_percent(f64::NAN).is_nan());
    }

    #[test]
    fn scroll_wraps_at_half_width() {
        assert_eq!(step_scroll(0.0, 100.0), 1.0);
        assert_eq!(step_scroll(48.0, 100.0), 49.0);
        assert_eq!(step_scroll(49.0, 100.0), 0.0);
        assert_eq!(wrap_scroll(0.0, 0.0), 0.0);
        assert_eq!(wrap_scroll(5.0, f64::NAN), 5.0);
    }
}
