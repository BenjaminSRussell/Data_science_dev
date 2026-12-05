//! Parity with the original C++ core: runs test/parity/cpp_core/commands.txt
//! through the Rust port and compares with expected.txt, which CI generates
//! from the original C++ sources (driver.cpp) and checks is up to date.
//! Set CPP_PARITY_OUT=<file> to also write the Rust outputs.

use ds_core::data_generator::DataGenerator;
use ds_core::economy;
use ds_core::game_state::GameState;
use ds_core::scorer::{self, Scorer};
use std::path::PathBuf;

fn dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../test/parity/cpp_core")
}

fn repeat(n: i32, mut f: impl FnMut() -> i32) -> String {
    (0..n).map(|_| f().to_string()).collect::<Vec<_>>().join(" ")
}

fn run(line: &str) -> String {
    let mut words = line.split_whitespace();
    let cmd = words.next().unwrap_or("");
    let rest: Vec<&str> = words.collect();
    let i = |k: usize| rest[k].parse::<i32>().unwrap();
    let u = |k: usize| rest[k].parse::<u32>().unwrap();
    let b = |k: usize| rest[k] != "0";
    match cmd {
        "reward" => economy::calculate_reward(i(0), i(1), rest[2].parse().unwrap()).to_string(),
        "rep" => economy::calculate_reputation(i(0)).to_string(),
        "salary" => economy::salary_multiplier(i(0)).to_string(),
        "required" => economy::required_reputation(i(0)).to_string(),
        "promote" => economy::can_promote(i(0), i(1)).to_string(),
        "difficulty" => economy::difficulty_for_rank(i(0)).to_string(),
        "base" => economy::base_reward(i(0)).to_string(),
        "potential" => economy::potential_reward(i(0), i(1)).to_string(),
        "timelimit" => economy::time_limit_for_difficulty(i(0)).to_string(),
        "combine" => scorer::combine_scores(i(0), i(1), i(2)).to_string(),
        "stars" => scorer::stars_from_score(i(0)).to_string(),
        "chartscore" => {
            let mut s = Scorer::with_seed(u(0));
            repeat(i(1), || s.calculate_chart_score(rest[2], rest[3], b(4), b(5), b(6)))
        }
        "clarity" => {
            let mut s = Scorer::with_seed(u(0));
            repeat(i(1), || s.score_visual_clarity(b(2), b(3), b(4)))
        }
        "accuracy" => {
            let mut s = Scorer::with_seed(u(0));
            repeat(i(1), || s.score_data_accuracy())
        }
        "approp" => {
            let mut s = Scorer::with_seed(u(0));
            repeat(i(1), || s.score_chart_appropriateness(rest[2], rest[3]))
        }
        "gs" => {
            let mut gs = GameState::new();
            for op in rest[0].split(',') {
                let (name, v) = op.split_once(':').map_or((op, 0), |(n, v)| (n, v.parse().unwrap()));
                match name {
                    "setMoney" => gs.set_money(v),
                    "addMoney" => gs.add_money(v),
                    "setReputation" => gs.set_reputation(v),
                    "addReputation" => gs.add_reputation(v),
                    "setRankIndex" => gs.set_rank_index(v),
                    "addToTotalEarned" => gs.add_to_total_earned(v),
                    "incTasks" => gs.increment_tasks_completed(),
                    "incPerfect" => gs.increment_perfect_scores(),
                    "reset" => gs.reset(),
                    _ => panic!("unknown gs op {name}"),
                }
            }
            gs.to_json()
        }
        "fromjson" => {
            let mut gs = GameState::new();
            gs.set_money(777); // from_json must reset first
            gs.load_json(line.get(9..).unwrap_or(""));
            gs.to_json()
        }
        "gen" => {
            let mut g = DataGenerator::with_seed(u(0));
            rest[1]
                .split(',')
                .map(|item| {
                    let p: Vec<&str> = item.split(':').collect();
                    match p[0] {
                        "q" => g.quarterly_sales_json(),
                        "m" => g.monthly_revenue_json(),
                        "p" => g.product_comparison_json(),
                        "c" => g.category_breakdown_json(),
                        "t" => g.trend_analysis_json(),
                        "r" => g.random_data_json(p[1].parse().unwrap(), p[2].parse().unwrap(), p[3].parse().unwrap()),
                        other => panic!("unknown gen kind {other}"),
                    }
                })
                .collect::<Vec<_>>()
                .join("|")
        }
        _ => "unknown command".to_string(),
    }
}

#[test]
fn matches_original_cpp() {
    let commands = std::fs::read_to_string(dir().join("commands.txt")).expect("commands.txt");
    let actual: Vec<String> = commands.lines().map(run).collect();
    if let Ok(out) = std::env::var("CPP_PARITY_OUT") {
        std::fs::write(out, actual.join("\n") + "\n").unwrap();
    }
    let expected = std::fs::read_to_string(dir().join("expected.txt")).expect("expected.txt (from driver.cpp)");
    let expected: Vec<&str> = expected.lines().collect();
    assert_eq!(actual.len(), expected.len(), "line count");
    let mismatches: Vec<String> = commands
        .lines()
        .zip(actual.iter().zip(&expected))
        .filter(|(_, (a, e))| a != *e)
        .take(10)
        .map(|(c, (a, e))| format!("{c}\n  rust: {a}\n  c++:  {e}"))
        .collect();
    assert!(
        mismatches.is_empty(),
        "{} commands differ, first:\n{}",
        mismatches.len(),
        mismatches.join("\n")
    );
}
