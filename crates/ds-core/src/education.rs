//! EducationSystem rules (from src/js/game/EducationSystem.js): the course
//! and degree catalogs, exam pass marks, enrollment checks, course and degree
//! rewards and degree progress. The JS class keeps the per-instance state
//! (completed list, degree flags), the side effects (stats, news, toasts) and
//! the messages.

use crate::js_math;

pub struct Question {
    pub q: &'static str,
    pub options: [&'static str; 4],
    pub correct: u32,
}

pub struct Course {
    pub id: &'static str,
    pub name: &'static str,
    pub cost: f64,
    /// None where the original catalog entry has no `prereqs` key.
    pub prereqs: Option<&'static [&'static str]>,
    pub description: &'static str,
    pub questions: &'static [Question],
}

pub struct Degree {
    pub key: &'static str,
    pub name: &'static str,
    pub reqs: &'static [&'static str],
    pub reputation: f64,
    /// Stat XP, in the order it is awarded.
    pub stats: &'static [(&'static str, f64)],
}

pub struct Reward {
    pub stats: &'static [(&'static str, f64)],
    pub money: f64,
    pub reputation: f64,
}

/// Share of questions needed to pass. With every course at 3+ questions this
/// is reachable without a perfect score (#1265).
pub const PASS_RATIO: f64 = 0.6;

pub const DEGREES: [Degree; 3] = [
    Degree {
        key: "bootcamp",
        name: "Data Science Bootcamp",
        reqs: &["python_101", "sql_101"],
        reputation: 25.0,
        stats: &[("intelligence", 40.0)],
    },
    Degree {
        key: "bachelors",
        name: "B.S. Computer Science",
        reqs: &["python_201", "stats_201", "ml_intro"],
        reputation: 60.0,
        stats: &[("intelligence", 80.0), ("analytics", 40.0)],
    },
    Degree {
        key: "masters",
        name: "M.S. Data Science",
        reqs: &["advanced_ml", "deep_learning", "ethics_ai"],
        reputation: 120.0,
        stats: &[("intelligence", 120.0), ("analytics", 80.0)],
    },
];

pub const COURSES: [Course; 8] = [
    Course {
        id: "python_101",
        name: "Python 101",
        cost: 500.0,
        prereqs: Some(&[]),
        description: "Learn the basics of Python programming.",
        questions: &[
            Question {
                q: "What is the correct file extension for Python files?",
                options: [".pt", ".py", ".pyt", ".python"],
                correct: 1,
            },
            Question {
                q: "Which of these is NOT a valid variable name?",
                options: ["my_var", "2variable", "_var", "var2"],
                correct: 1,
            },
            Question {
                q: "What is the output of print(2 ** 3)?",
                options: ["6", "8", "9", "5"],
                correct: 1,
            },
        ],
    },
    Course {
        id: "sql_101",
        name: "SQL Fundamentals",
        cost: 500.0,
        prereqs: Some(&[]),
        description: "Master database querying.",
        questions: &[
            Question {
                q: "Which statement is used to extract data from a database?",
                options: ["GET", "OPEN", "SELECT", "EXTRACT"],
                correct: 2,
            },
            Question {
                q: "Which clause is used to filter records?",
                options: ["WHERE", "FILTER", "WHEN", "IF"],
                correct: 0,
            },
            Question {
                q: "How do you select all columns from a table named 'Users'?",
                options: [
                    "SELECT all FROM Users",
                    "SELECT * FROM Users",
                    "SELECT Users",
                    "GET Users",
                ],
                correct: 1,
            },
        ],
    },
    Course {
        id: "stats_201",
        name: "Statistics for DS",
        cost: 1000.0,
        prereqs: Some(&["python_101"]),
        description: "Probability distributions and hypothesis testing.",
        questions: &[
            Question {
                q: "What is the median of [1, 3, 3, 6, 7, 8, 9]?",
                options: ["3", "6", "7", "5.2"],
                correct: 1,
            },
            Question {
                q: "In a normal distribution, what % of data falls within 1 SD?",
                options: ["50%", "68%", "95%", "99%"],
                correct: 1,
            },
            Question {
                q: "A p-value below 0.05 usually means...",
                options: [
                    "The null hypothesis is proven",
                    "The result is statistically significant",
                    "The sample is too small",
                    "The effect is large",
                ],
                correct: 1,
            },
        ],
    },
    Course {
        id: "ml_intro",
        name: "Intro to Machine Learning",
        cost: 1500.0,
        prereqs: Some(&["python_101", "sql_101"]),
        description: "Supervised vs Unsupervised learning.",
        questions: &[
            Question {
                q: "Which of these is a Supervised Learning algorithm?",
                options: ["K-Means", "Linear Regression", "PCA", "Apriori"],
                correct: 1,
            },
            Question {
                q: "What is 'Overfitting'?",
                options: [
                    "Model is too simple",
                    "Model memorizes noise",
                    "Model is too slow",
                    "Data is missing",
                ],
                correct: 1,
            },
            Question {
                q: "Why hold out a test set?",
                options: [
                    "To train faster",
                    "To estimate performance on unseen data",
                    "To remove outliers",
                    "To balance classes",
                ],
                correct: 1,
            },
        ],
    },
    Course {
        id: "python_201",
        name: "Python 201",
        cost: 1000.0,
        prereqs: None,
        description: "Advanced Python: OOP, decorators, and data structures.",
        questions: &[
            Question {
                q: "Which keyword defines a class in Python?",
                options: ["class", "def", "struct", "object"],
                correct: 0,
            },
            Question {
                q: "What does a decorator do?",
                options: [
                    "Deletes a function",
                    "Modifies a function's behavior",
                    "Compiles Python to C",
                    "Imports a module",
                ],
                correct: 1,
            },
            Question {
                q: "Which of these is a mutable data structure?",
                options: ["tuple", "str", "list", "frozenset"],
                correct: 2,
            },
        ],
    },
    Course {
        id: "advanced_ml",
        name: "Advanced Machine Learning",
        cost: 2500.0,
        prereqs: None,
        description: "Ensembles, regularization, and model tuning.",
        questions: &[
            Question {
                q: "Which algorithm builds an ensemble of decision trees?",
                options: ["Random Forest", "K-Means", "Naive Bayes", "Linear Regression"],
                correct: 0,
            },
            Question {
                q: "L2 regularization is also known as?",
                options: ["Ridge", "Lasso", "Dropout", "Bagging"],
                correct: 0,
            },
            Question {
                q: "Which metric is best for imbalanced classification?",
                options: ["Accuracy", "F1 Score", "MSE", "R-squared"],
                correct: 1,
            },
        ],
    },
    Course {
        id: "deep_learning",
        name: "Deep Learning",
        cost: 3000.0,
        prereqs: None,
        description: "Neural networks, backpropagation, and CNNs.",
        questions: &[
            Question {
                q: "What is the purpose of backpropagation?",
                options: [
                    "Shuffle the data",
                    "Update weights using gradients",
                    "Drop out neurons",
                    "Normalize inputs",
                ],
                correct: 1,
            },
            Question {
                q: "Which architecture is best for image classification?",
                options: ["CNN", "RNN", "Decision Tree", "SVM"],
                correct: 0,
            },
            Question {
                q: "What does a ReLU activation output for x = -3?",
                options: ["-3", "3", "0", "1"],
                correct: 2,
            },
        ],
    },
    Course {
        id: "ethics_ai",
        name: "Ethics in AI",
        cost: 2000.0,
        prereqs: None,
        description: "Bias, fairness, and responsible AI practices.",
        questions: &[
            Question {
                q: "What is 'algorithmic bias'?",
                options: [
                    "A bug in the code",
                    "Systematic unfairness in model outputs",
                    "Slow training",
                    "Missing data",
                ],
                correct: 1,
            },
            Question {
                q: "Which principle requires models to be understandable to users?",
                options: ["Transparency", "Profitability", "Scalability", "Latency"],
                correct: 0,
            },
            Question {
                q: "What is a key concern with training on biased data?",
                options: [
                    "Faster inference",
                    "Reinforcing existing inequalities",
                    "Lower memory use",
                    "Simpler models",
                ],
                correct: 1,
            },
        ],
    },
];

pub fn course(id: &str) -> Option<&'static Course> {
    COURSES.iter().find(|c| c.id == id)
}

/// Correct answers needed to pass an exam of `total` questions
/// (`total` is `Number(...)` of the JS value).
pub fn required_correct(total: f64) -> f64 {
    let n = js_math::max(0.0, js_math::or_zero(total));
    if n == 0.0 {
        0.0
    } else {
        js_math::max(1.0, (n * PASS_RATIO - 1e-9).ceil())
    }
}

/// Exam percentage as finishExam shows it: Math.round((score / total) * 100), or 0 for an empty exam.
/// Math.round rounds halves up, so the result is `floor(x)` plus one when the fraction is at least 0.5.
pub fn exam_percent(score: f64, total: f64) -> f64 {
    // Same as `!(total > 0.0)`: NaN totals take the empty-exam branch.
    if total.is_nan() || total <= 0.0 {
        return 0.0;
    }
    let x = (score / total) * 100.0;
    if !x.is_finite() {
        return x;
    }
    let floor = x.floor();
    if x - floor >= 0.5 { floor + 1.0 } else { floor }
}

/// Pass decision in finishExam: a non-empty exam where the correct count reaches `required_correct`.
pub fn exam_passed(score: f64, total: f64) -> bool {
    total > 0.0 && score >= required_correct(total)
}

#[derive(Debug, PartialEq)]
pub enum EnrollError {
    Completed,
    Unknown,
    /// Missing prerequisite ids, in catalog order.
    Prereqs(Vec<&'static str>),
    Funds,
}

fn done(completed: &[String], id: &str) -> bool {
    completed.iter().any(|c| c == id)
}

/// `canEnroll`: every check, charging nothing. Returns the tuition.
pub fn can_enroll(id: Option<&str>, completed: &[String], money: f64) -> Result<f64, EnrollError> {
    if id.is_some_and(|id| done(completed, id)) {
        return Err(EnrollError::Completed);
    }
    let course = id.and_then(course).ok_or(EnrollError::Unknown)?;
    let missing: Vec<_> = course
        .prereqs
        .unwrap_or(&[])
        .iter()
        .copied()
        .filter(|p| !done(completed, p))
        .collect();
    if !missing.is_empty() {
        return Err(EnrollError::Prereqs(missing));
    }
    if money < course.cost {
        return Err(EnrollError::Funds);
    }
    Ok(course.cost)
}

const DEFAULT_REWARD: Reward = Reward {
    stats: &[("intelligence", 30.0), ("analytics", 20.0)],
    money: 50.0,
    reputation: 5.0,
};

/// `calculateCourseReward`: intro courses pay more than the default.
pub fn course_reward(id: Option<&str>) -> &'static Reward {
    const INTRO: Reward = Reward {
        stats: &[("intelligence", 50.0), ("analytics", 30.0)],
        money: 100.0,
        reputation: 10.0,
    };
    const STATS: Reward = Reward {
        stats: &[("analytics", 80.0), ("intelligence", 40.0)],
        money: 200.0,
        reputation: 20.0,
    };
    const ML: Reward = Reward {
        stats: &[("intelligence", 80.0), ("analytics", 60.0)],
        money: 250.0,
        reputation: 25.0,
    };
    match id {
        Some("python_101" | "sql_101") => &INTRO,
        Some("stats_201") => &STATS,
        Some("ml_intro") => &ML,
        _ => &DEFAULT_REWARD,
    }
}

/// `checkDegrees`: indexes of degrees not yet held whose courses are all done.
pub fn newly_earned(acquired: &[bool], completed: &[String]) -> Vec<usize> {
    DEGREES
        .iter()
        .enumerate()
        .filter(|(i, d)| !acquired.get(*i).copied().unwrap_or(false) && d.reqs.iter().all(|r| done(completed, r)))
        .map(|(i, _)| i)
        .collect()
}

/// `fromJSON`'s course list: catalog ids only, first occurrence kept.
pub fn normalize_completed(ids: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for id in ids {
        if course(id).is_some() && !out.contains(id) {
            out.push(id.clone());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    #[test]
    fn exam_percent_matches_math_round() {
        assert_eq!(exam_percent(1.0, 2.0), 50.0);
        assert_eq!(exam_percent(1.0, 8.0), 13.0); // 12.5 rounds up, as Math.round does
        assert_eq!(exam_percent(0.0, 0.0), 0.0);
        assert_eq!(exam_percent(3.0, 3.0), 100.0);
        assert_eq!(exam_percent(2.0, 3.0), 67.0); // 66.67
    }

    #[test]
    fn exam_pass_needs_a_non_empty_exam_and_the_required_count() {
        assert!(!exam_passed(0.0, 0.0));
        assert!(exam_passed(3.0, 3.0));
        let need = required_correct(10.0);
        assert!(exam_passed(need, 10.0));
        assert!(!exam_passed(need - 1.0, 10.0));
    }

    use super::*;

    fn list(ids: &[&str]) -> Vec<String> {
        ids.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn pass_marks() {
        assert_eq!(required_correct(0.0), 0.0);
        assert_eq!(required_correct(f64::NAN), 0.0);
        assert_eq!(required_correct(-4.0), 0.0);
        assert_eq!(required_correct(1.0), 1.0);
        assert_eq!(required_correct(3.0), 2.0);
        assert_eq!(required_correct(5.0), 3.0);
        assert_eq!(required_correct(10.0), 6.0);
    }

    #[test]
    fn enrollment() {
        assert_eq!(
            can_enroll(Some("python_101"), &list(&["python_101"]), 1e6),
            Err(EnrollError::Completed)
        );
        assert_eq!(can_enroll(Some("cooking"), &[], 1e6), Err(EnrollError::Unknown));
        assert_eq!(can_enroll(None, &[], 1e6), Err(EnrollError::Unknown));
        assert_eq!(
            can_enroll(Some("ml_intro"), &list(&["sql_101"]), 1e6),
            Err(EnrollError::Prereqs(vec!["python_101"]))
        );
        assert_eq!(can_enroll(Some("advanced_ml"), &[], 2499.0), Err(EnrollError::Funds));
        assert_eq!(can_enroll(Some("advanced_ml"), &[], 2500.0), Ok(2500.0));
        // NaN money is never "less than", like the original
        assert_eq!(can_enroll(Some("python_101"), &[], f64::NAN), Ok(500.0));
    }

    #[test]
    fn rewards_and_degrees() {
        assert_eq!(course_reward(Some("stats_201")).stats[0], ("analytics", 80.0));
        assert_eq!(course_reward(Some("deep_learning")).money, 50.0);
        let done = list(&["python_101", "sql_101", "python_201", "stats_201", "ml_intro"]);
        assert_eq!(newly_earned(&[false, false, false], &done), vec![0, 1]);
        assert_eq!(newly_earned(&[true, false, false], &done), vec![1]);
        assert_eq!(
            normalize_completed(&list(&["sql_101", "nope", "sql_101", "python_101"])),
            list(&["sql_101", "python_101"])
        );
    }
}
