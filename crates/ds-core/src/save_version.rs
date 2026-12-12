//! Save version decision (src/js/save/SaveManager.js, migrateSaveRecord). A record whose version
//! is above the supported version is unusable. Otherwise the record needs one migration step per
//! version below the supported one. JS keeps the step table, the record shape checks, the
//! parsing and the warnings, and still rejects a version with no registered step.

/// True when the save was written by a newer build than this one supports.
pub fn is_newer_than_supported(version: f64, supported: f64) -> bool {
    version > supported
}

/// Migration steps needed to bring a record of `version` up to `supported`. Only meaningful when
/// the record is not newer than supported.
pub fn steps_to_current(version: f64, supported: f64) -> f64 {
    (supported - version).max(0.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn newer_versions_are_rejected() {
        assert!(is_newer_than_supported(2.0, 1.0));
        assert!(!is_newer_than_supported(1.0, 1.0));
        assert!(!is_newer_than_supported(0.0, 1.0));
    }

    #[test]
    fn steps_count_up_to_supported() {
        assert_eq!(steps_to_current(0.0, 1.0), 1.0);
        assert_eq!(steps_to_current(1.0, 1.0), 0.0);
        assert_eq!(steps_to_current(0.0, 3.0), 3.0);
    }
}
