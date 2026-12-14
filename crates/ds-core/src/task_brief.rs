//! Task brief markup (src/js/game/taskBrief.js taskBriefHTML): HTML escaping of the row values
//! and the row markup. The JS wrapper keeps the row building (template fallback with `??`,
//! truthiness filters, `Array.isArray` lists, `String()` coercion) and strings with lone
//! surrogates, which cannot cross into Rust unchanged.

use wasm_bindgen::prelude::*;

/// Escapes `&`, `<`, `>`, `"` and `'` as the JS `escapeHtml` does. One pass gives the same
/// result as the JS replace chain because `&` is replaced first there.
pub fn escape_html(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for c in value.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

/// One brief row. The label is inserted as is (the JS labels are fixed text); the value is escaped.
pub fn row_html(label: &str, value: &str) -> String {
    format!(
        "<div class=\"task-brief-row\"><span class=\"task-brief-label\">{label}</span> {}</div>",
        escape_html(value)
    )
}

/// All rows joined with no separator. Pairs past the shorter list are ignored.
pub fn brief_html(labels: &[String], values: &[String]) -> String {
    labels.iter().zip(values).map(|(l, v)| row_html(l, v)).collect()
}

/// The brief markup for parallel label and value lists (values already `String()`-coerced and
/// checked well-formed in JS).
#[wasm_bindgen(js_name = taskBriefRowsHtml)]
pub fn task_brief_rows_html(labels: Vec<String>, values: Vec<String>) -> String {
    brief_html(&labels, &values)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_the_five_characters() {
        assert_eq!(
            escape_html(r#"<a href="x">Tom & 'Jo'</a>"#),
            "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jo&#39;&lt;/a&gt;"
        );
    }

    #[test]
    fn existing_entities_are_escaped_again() {
        assert_eq!(escape_html("&amp;&lt;"), "&amp;amp;&amp;lt;");
    }

    #[test]
    fn plain_and_unicode_text_pass_through() {
        assert_eq!(escape_html(""), "");
        assert_eq!(escape_html("finance / banking"), "finance / banking");
        assert_eq!(escape_html("caf\u{e9} \u{1F600} <"), "caf\u{e9} \u{1F600} &lt;");
    }

    const OPEN: &str = "<div class=\"task-brief-row\"><span class=\"task-brief-label\">";

    #[test]
    fn row_markup_matches_js() {
        let want = format!("{OPEN}Tools</span> XGBoost, &lt;b&gt;SQL&lt;/b&gt;</div>");
        assert_eq!(row_html("Tools", "XGBoost, <b>SQL</b>"), want);
    }

    #[test]
    fn rows_join_without_separator() {
        let labels = ["Domain".to_string(), "Context".to_string()];
        let values = ["a".to_string(), "b&c".to_string()];
        let want = format!("{OPEN}Domain</span> a</div>{OPEN}Context</span> b&amp;c</div>");
        assert_eq!(brief_html(&labels, &values), want);
        assert_eq!(brief_html(&[], &[]), "");
    }
}
