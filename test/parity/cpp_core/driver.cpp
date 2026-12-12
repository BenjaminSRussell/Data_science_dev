// Parity driver for the ORIGINAL C++ core (src/cpp at main a26b5682, before
// the Rust port removed it). Reads commands.txt on stdin, prints one output
// line per command; CI compares that with expected.txt and with the Rust
// runners. Build (see .github/workflows/build.yml):
//   g++ -std=c++17 -O1 -I<orig>/src/cpp driver.cpp <orig>/src/cpp/{game_state,data_generator,task_system,scorer,economy}.cpp
#include <iostream>
#include <random>
#include <sstream>
#include <string>
#include <vector>

// The generator's mt19937 is private and only seeded from random_device;
// open it up so the driver can seed it (test-only)
#define private public
#include "data_generator.h"
#undef private
#include "economy.h"
#include "game_state.h"
#include "scorer.h"
#include "task_system.h"

static std::vector<std::string> split(const std::string &s, char sep) {
  std::vector<std::string> out;
  std::stringstream ss(s);
  std::string item;
  while (std::getline(ss, item, sep))
    out.push_back(item);
  return out;
}

template <typename F> static std::string repeat(int n, F f) {
  std::ostringstream os;
  for (int i = 0; i < n; i++)
    os << (i ? " " : "") << f();
  return os.str();
}

int main() {
  std::string line;
  Economy economy;
  TaskSystem tasks;
  while (std::getline(std::cin, line)) {
    std::istringstream in(line);
    std::string cmd;
    in >> cmd;
    std::ostringstream out;
    if (cmd == "reward") {
      int b, s;
      double m;
      in >> b >> s >> m;
      out << economy.calculateReward(b, s, m);
    } else if (cmd == "rep") {
      int s;
      in >> s;
      out << economy.calculateReputation(s);
    } else if (cmd == "salary") {
      int r;
      in >> r;
      out.precision(17);
      out << economy.getSalaryMultiplier(r);
    } else if (cmd == "required") {
      int r;
      in >> r;
      out << economy.getRequiredReputation(r);
    } else if (cmd == "promote") {
      int rep, rank;
      in >> rep >> rank;
      out << (economy.canPromote(rep, rank) ? "true" : "false");
    } else if (cmd == "difficulty") {
      int r;
      in >> r;
      out << tasks.getDifficultyForRank(r);
    } else if (cmd == "base") {
      int d;
      in >> d;
      out << tasks.getBaseReward(d);
    } else if (cmd == "potential") {
      int r, d;
      in >> r >> d;
      out << tasks.calculatePotentialReward(r, d);
    } else if (cmd == "timelimit") {
      int d;
      in >> d;
      out << tasks.getTimeLimitForDifficulty(d);
    } else if (cmd == "combine") {
      int a, c, x;
      in >> a >> c >> x;
      out << Scorer::combineScores(a, c, x);
    } else if (cmd == "stars") {
      int s;
      in >> s;
      Scorer sc(1);
      out << sc.getStarsFromScore(s);
    } else if (cmd == "chartscore") {
      unsigned int seed;
      int n, l, t, g;
      std::string dt, ct;
      in >> seed >> n >> dt >> ct >> l >> t >> g;
      Scorer sc(seed);
      out << repeat(n, [&] { return sc.calculateChartScore(dt, ct, l, t, g); });
    } else if (cmd == "clarity") {
      unsigned int seed;
      int n, l, t, g;
      in >> seed >> n >> l >> t >> g;
      Scorer sc(seed);
      out << repeat(n, [&] { return sc.scoreVisualClarity(l, t, g); });
    } else if (cmd == "accuracy") {
      unsigned int seed;
      int n;
      in >> seed >> n;
      Scorer sc(seed);
      out << repeat(n, [&] { return sc.scoreDataAccuracy(); });
    } else if (cmd == "approp") {
      unsigned int seed;
      int n;
      std::string dt, ct;
      in >> seed >> n >> dt >> ct;
      Scorer sc(seed);
      out << repeat(n, [&] { return sc.scoreChartAppropriateness(dt, ct); });
    } else if (cmd == "gs") {
      std::string ops;
      in >> ops;
      GameState gs;
      for (const auto &op : split(ops, ',')) {
        auto kv = split(op, ':');
        int v = kv.size() > 1 ? std::stoi(kv[1]) : 0;
        if (kv[0] == "setMoney") gs.setMoney(v);
        else if (kv[0] == "addMoney") gs.addMoney(v);
        else if (kv[0] == "setReputation") gs.setReputation(v);
        else if (kv[0] == "addReputation") gs.addReputation(v);
        else if (kv[0] == "setRankIndex") gs.setRankIndex(v);
        else if (kv[0] == "addToTotalEarned") gs.addToTotalEarned(v);
        else if (kv[0] == "incTasks") gs.incrementTasksCompleted();
        else if (kv[0] == "incPerfect") gs.incrementPerfectScores();
        else if (kv[0] == "reset") gs.reset();
      }
      out << gs.toJSON();
    } else if (cmd == "fromjson") {
      GameState gs;
      gs.setMoney(777); // fromJSON must reset first
      gs.fromJSON(line.size() > 9 ? line.substr(9) : "");
      out << gs.toJSON();
    } else if (cmd == "gen") {
      unsigned int seed;
      std::string spec;
      in >> seed >> spec;
      DataGenerator g;
      g.rng.seed(seed);
      bool first = true;
      for (const auto &item : split(spec, ',')) {
        auto p = split(item, ':');
        if (!first) out << "|";
        first = false;
        if (p[0] == "q") out << g.generateQuarterlySalesJSON();
        else if (p[0] == "m") out << g.generateMonthlyRevenueJSON();
        else if (p[0] == "p") out << g.generateProductComparisonJSON();
        else if (p[0] == "c") out << g.generateCategoryBreakdownJSON();
        else if (p[0] == "t") out << g.generateTrendAnalysisJSON();
        else if (p[0] == "r")
          out << g.generateRandomDataJSON(std::stoi(p[1]), std::stoi(p[2]), std::stoi(p[3]));
      }
    } else {
      out << "unknown command";
    }
    std::cout << out.str() << "\n";
  }
  return 0;
}
