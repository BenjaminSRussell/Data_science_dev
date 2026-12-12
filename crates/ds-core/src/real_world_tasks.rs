//! Workflow task rules (src/js/game/work/RealWorldTaskSystem.js). Which workflow a draw picks,
//! which step a click completes (snapping a corrupt index to the first open step), when the
//! task is done, how much history to drop, and the progress shown. JS keeps the workflow table,
//! rewards, ids and clocks.
//!
//! Comparisons follow JS: NaN fails every comparison, so a NaN step is "out of range but not
//! past the end" and snaps to the first open step, as in the original.

/// Task history kept in saves.
pub const HISTORY_CAP: usize = 100;

/// The workflow a draw in [0, 1) picks from `count` available.
pub fn pick_index(draw: f64, count: f64) -> f64 {
    (draw * count).floor()
}

/// The step a click completes, or -1 when the task is finished instead: the current step when
/// it is in range; past the end, or no open step left, finishes; otherwise the first open step.
pub fn step_to_complete(current: f64, steps: f64, first_open: f64) -> f64 {
    let in_range = current >= 0.0 && current < steps;
    if in_range {
        current
    } else if current >= steps || first_open == -1.0 {
        -1.0
    } else {
        first_open
    }
}

/// Whether the task is done after a step.
pub fn task_done(current: f64, steps: f64) -> bool {
    current >= steps
}

/// How many of the oldest history entries to drop so at most HISTORY_CAP remain.
pub fn history_drop(len: usize) -> usize {
    len.saturating_sub(HISTORY_CAP)
}

/// Percent of steps completed (0/0 is NaN, as in JS).
pub fn progress(completed: f64, steps: f64) -> f64 {
    completed / steps * 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps() {
        assert_eq!(pick_index(0.99, 4.0), 3.0);
        assert_eq!(step_to_complete(1.0, 3.0, 0.0), 1.0);
        assert_eq!(step_to_complete(3.0, 3.0, 0.0), -1.0);
        assert_eq!(step_to_complete(-2.0, 3.0, 2.0), 2.0);
        assert_eq!(step_to_complete(-2.0, 3.0, -1.0), -1.0);
        assert_eq!(step_to_complete(f64::NAN, 3.0, 1.0), 1.0);
        assert!(task_done(3.0, 3.0) && !task_done(2.0, 3.0));
        assert_eq!(history_drop(105), 5);
        assert_eq!(history_drop(40), 0);
        assert_eq!(progress(1.0, 4.0), 25.0);
        assert!(progress(0.0, 0.0).is_nan());
    }
}
