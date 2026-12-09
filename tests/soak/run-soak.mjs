/**
 * Seeded headless soak for the Data_science_dev browser build (playtest tool).
 * Plays many in-game days with a seeded random mix of actions for one play style, checks
 * invariants after every action (finite money/energy, no negative savings or loan, no stuck
 * work overlay), and every --rt days saves, reloads GameState and checks it round-trips.
 *
 *   node tests/soak/run-soak.mjs --seed 1 --days 30 --style saver --rt 10     (short, gate)
 *   node tests/soak/run-soak.mjs --seed 101 --days 365 --style trader --rt 15 (long, opt-in)
 *
 * Needs the built app served on SOAK_URL (default http://127.0.0.1:4173, e.g. `npm run build`
 * then `npx vite preview --port 4173`). Exit code 1 when any invariant is violated.
 */
import { createRequire } from 'module';
import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const req = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = req('playwright');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]);
  return acc;
}, []));
const SEED = Number(args.seed ?? 12345);
const DAYS = Number(args.days ?? 365);
const STYLE = args.style ?? 'saver';
const RT_EVERY = Number(args.rt ?? 30);
const URL_BASE = process.env.SOAK_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = args.out ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
if (!['saver', 'trader', 'borrower', 'idler'].includes(STYLE)) throw new Error('unknown --style ' + STYLE);
mkdirSync(OUT_DIR, { recursive: true });
const WEIGHTS = {
  saver: { deposit: 6, withdraw: 1, work: 3, close: 3, library: 1, travel: 1, rapidWork: 1, vehicleBuy: 0.5, repay: 1, loan: 0, stockBuy: 0, stockSell: 0, vehicleSell: 0.2 },
  trader: { stockBuy: 6, stockSell: 6, deposit: 1, withdraw: 1, work: 2, close: 2, library: 0.5, travel: 0.5, rapidWork: 0.5, vehicleBuy: 0.2, repay: 0, loan: 0.5, vehicleSell: 0.2 },
  borrower: { loan: 6, repay: 2, deposit: 0.5, withdraw: 1, work: 2, close: 2, library: 0.5, travel: 0.5, rapidWork: 0.5, vehicleBuy: 1, stockBuy: 0.5, stockSell: 0.5, vehicleSell: 0.5 },
  idler: { travel: 0.2, rapidWork: 0, work: 0.2, close: 0.2, deposit: 0.2, withdraw: 0.2, loan: 0, repay: 0, stockBuy: 0, stockSell: 0, vehicleBuy: 0, vehicleSell: 0, library: 0 }
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await page.goto(URL_BASE + '/');
await page.locator('#btn-new-game').click();
await page.waitForTimeout(1500);
await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30000 });
await page.evaluate((seed) => {
  let a = seed >>> 0;
  window.__rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.game.gameState.money = 2000;
  window.game.stockMarket.checkTradingLicense = () => ({ allowed: true });
  window.game.gameState.legalSystem.licenses.drivers_license = true;
  window.game.gameState.legalSystem.licenses.series_7 = true;
}, SEED);

const ACTIONS = [
  ['work', 'g.gameState.projectSystem.activeProject || (g.gameState.projectSystem.availableContracts[0] && g.handleStartProject(g.gameState.projectSystem.availableContracts[0].id)); if (g.timeManager.energy >= 15) g.handleWorkOnProject(); "ok"'],
  ['close', 'document.getElementById("btn-advance-work")?.click(); document.getElementById("btn-advance-work")?.click(); "ok"'],
  ['deposit', 'g.bankSystem.deposit(Math.floor(__rand()*300)+1).success'],
  ['withdraw', 'g.bankSystem.withdraw(Math.floor(__rand()*300)+1).success'],
  ['loan', 'g.bankSystem.takeLoan(Math.floor(__rand()*500)+1).success'],
  ['repay', 'g.bankSystem.repayLoan(Math.floor(__rand()*400)+1).success'],
  ['stockBuy', 'g.stockMarket.buyStock(g.stockMarket.stocks[Math.floor(__rand()*g.stockMarket.stocks.length)].id, Math.floor(__rand()*5)+1).success'],
  ['stockSell', 'g.stockMarket.sellStock(g.stockMarket.stocks[Math.floor(__rand()*g.stockMarket.stocks.length)].id, Math.floor(__rand()*3)+1).success'],
  ['vehicleBuy', 'g.gameState.worldMap.buyVehicle(["used_car","bus_pass","sedan"][Math.floor(__rand()*3)]).success'],
  ['vehicleSell', 'g.gameState.worldMap.sellVehicle(["used_car","bus_pass","sedan"][Math.floor(__rand()*3)]).success'],
  ['library', 'g.handleLearnLibrary(["lib_soup","lib_selenium","lib_pandas"][Math.floor(__rand()*3)]), "ok"'],
  ['travel', 'g.handleTravel(["home","downtown","office"][Math.floor(__rand()*3)]), "ok"'],
  ['rapidWork', 'for (let i=0;i<5;i++) { if (g.timeManager.energy >= 15) g.handleWorkOnProject(); } "ok"']
];

const report = { style: STYLE, seed: SEED, days: 0, actions: {}, violations: [], stuck: [], maxMoney: 0, minMoney: 0, snapshots: [] };
const check = (label) => page.evaluate(() => {
  const g = window.game, gs = g.gameState, bank = gs.bank || {};
  const bad = [];
  const fin = (k, v) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(k + '=' + v); };
  fin('money', gs.money); fin('rep', gs.reputation); fin('energy', g.timeManager.energy);
  fin('savings', bank.savings); fin('loan', bank.loan); fin('credit', bank.creditScore);
  if ((bank.savings ?? 0) < 0) bad.push('savings<0=' + bank.savings);
  if ((bank.loan ?? 0) < 0) bad.push('loan<0=' + bank.loan);
  if (g.timeManager.energy < 0 || g.timeManager.energy > g.timeManager.maxEnergy) bad.push('energy range=' + g.timeManager.energy);
  const overlay = !document.getElementById('working-overlay').classList.contains('hidden');
  const session = !!(g.workSession && g.workSession.active);
  return { bad, overlayOpenNoSession: overlay && !session, money: gs.money };
}).then(r => ({ label, ...r }));

let rnd = (await page.evaluate(() => window.__rand()));
for (let day = 1; day <= DAYS; day++) {
  for (let n = 0; n < 4; n++) {
    const pick = await page.evaluate(() => window.__rand());
    const w = WEIGHTS[STYLE]; const total = ACTIONS.reduce((t, a) => t + (w[a[0]] ?? 1), 0);
    let acc = pick * total; let act = ACTIONS[0];
    for (const a of ACTIONS) { acc -= (w[a[0]] ?? 1); if (acc <= 0) { act = a; break; } }
    report.actions[act[0]] = (report.actions[act[0]] || 0) + 1;
    try {
      await page.evaluate((src) => { const g = window.game; eval(src); }, act[1]);
    } catch (e) { report.violations.push({ day, act: act[0], err: e.message.slice(0, 120) }); }
    const c = await check(act[0]);
    if (c.bad.length) report.violations.push({ day, act: act[0], bad: c.bad });
    if (c.overlayOpenNoSession) report.stuck.push({ day, act: act[0] });
    report.maxMoney = Math.max(report.maxMoney, c.money); report.minMoney = Math.min(report.minMoney, c.money);
  }
  // Close any open work overlay, then advance the day
  await page.evaluate(() => { for (let k = 0; k < 40; k++) { const ov = !document.getElementById('working-overlay').classList.contains('hidden'); if (!ov) break; document.getElementById('btn-advance-work')?.click(); } window.game.handleTimeAdvance(4); });
  report.days = day;
  if (day % RT_EVERY === 0) {
    const rt = await page.evaluate(() => {
      const g = window.game, gs = g.gameState;
      const slot = g.currentSaveSlot ?? 0;
      g.saveManager.saveGame(gs, slot);
      const saved = JSON.parse(JSON.stringify(gs));
      const fresh = new gs.constructor();
      const ok = g.saveManager.loadGame(fresh, slot);
      const again = JSON.parse(JSON.stringify(fresh));
      const diffs = [];
      const keys = new Set([...Object.keys(saved), ...Object.keys(again)]);
      for (const k of keys) {
        const a = String(JSON.stringify(saved[k]) ?? 'undef'), b = String(JSON.stringify(again[k]) ?? 'undef');
        // Subsystems (timeManager, worldMap, ...) are rebuilt by continueGame, not GameState.fromJSON
        if (again[k] === undefined || again[k] === null) continue;
        // Defaults filled in on load (e.g. settings.soundEnabled) are additions, not losses:
        // compare only the keys the save already had when both sides are plain objects.
        if (saved[k] && again[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k])) {
          const lost = Object.keys(saved[k]).filter(s => JSON.stringify(saved[k][s]) !== JSON.stringify(again[k][s]));
          if (lost.length) diffs.push({ k, before: a.slice(0, 160), after: b.slice(0, 160), lost });
          continue;
        }
        if (a !== b) diffs.push({ k, before: a.slice(0, 160), after: b.slice(0, 160) });
      }
      return { ok: !!ok, diffs };
    });
    if (!rt.ok || rt.diffs.length) report.roundTrip = (report.roundTrip || []).concat([{ day, ...rt }]);
    report.roundTripChecks = (report.roundTripChecks || 0) + 1;
  }
  if (day % 30 === 0) {
    const snap = await page.evaluate(() => ({ day: window.game.timeManager.totalDays, money: window.game.gameState.money, rep: window.game.gameState.reputation, savings: window.game.gameState.bank.savings, loan: window.game.gameState.bank.loan, energy: window.game.timeManager.energy }));
    report.snapshots.push(snap);
    writeFileSync(path.join(OUT_DIR, `soak-${STYLE}-${SEED}.json`), JSON.stringify({ ...report, errs: [...new Set(errs)].slice(0, 20) }, null, 1));
  }
}
report.errs = [...new Set(errs)].slice(0, 30);
report.errCount = errs.length;
writeFileSync(path.join(OUT_DIR, `soak-${STYLE}-${SEED}.json`), JSON.stringify(report, null, 1));
const failures = report.violations.length + report.stuck.length + (report.roundTrip || []).length;
console.log('DONE', STYLE, SEED, 'roundTrip', report.roundTripChecks, 'diffs', (report.roundTrip||[]).length, 'days', report.days, 'violations', report.violations.length, 'stuck', report.stuck.length, 'errs', errs.length);
await browser.close();
process.exitCode = failures ? 1 : 0;
