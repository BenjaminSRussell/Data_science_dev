/**
 * Smoke: the built game loads in a real browser, the Rust/WASM core is
 * instantiated, and game code that goes through the ported modules works.
 */
import { test, expect } from '@playwright/test';

test('game boots with the Rust/WASM core', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');

    // Booted: MainGame exists and the menu screen is shown, no boot error overlay
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await expect(page.locator('#screen-menu')).toBeVisible();
    await expect(page.getByText('CRITICAL BOOT ERROR')).toHaveCount(0);

    // The WASM module itself loaded
    const version = await page.evaluate(() => window.__DS_CORE__.coreVersion());
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);

    // dataFormat (Rust) through the real game: TaskSystem generators
    const result = await page.evaluate(() => {
        const ts = window.game.taskSystem;
        const cat = ts.generateCategoryBreakdownData();
        const demo = ts.generateDemographicsData();
        return {
            catShares: cat.datasets.Percentage,
            catIsArray: Array.isArray(cat.datasets.Percentage),
            demoShares: demo.datasets.Percentage,
            split: window.__DS_CORE__.proportionalSplit(new Float64Array([1, 1, 1]), 100).join(','),
            currency: [window.__DS_CORE__.isCurrencyColumn('sales ($)'), window.__DS_CORE__.isCurrencyColumn('units')]
        };
    });
    expect(result.catIsArray).toBe(true);
    expect(result.catShares).toHaveLength(5);
    expect(result.catShares.reduce((a, b) => a + b, 0)).toBe(100);
    for (const s of result.catShares) {
        expect(s).toBeGreaterThanOrEqual(10);
        expect(s).toBeLessThanOrEqual(40);
    }
    expect(result.demoShares.reduce((a, b) => a + b, 0)).toBe(100);
    expect(result.split).toBe('34,33,33');
    expect(result.currency).toEqual([true, false]);

    // Currency columns in the task data table are formatted (isCurrencyColumn)
    await page.evaluate(() => {
        const ts = window.game.taskSystem;
        ts.updateDataTable(ts.generateCategoryBreakdownData());
    });
    const currencyCells = page.locator('#data-table tbody td.currency-cell');
    await expect(currencyCells).toHaveCount(5);
    expect(await currencyCells.first().textContent()).toMatch(/^\$\d/);
    await expect(page.locator('#data-table tbody td.percentage-cell')).toHaveCount(5);

    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('bank screen works through the Rust/WASM bank rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    // Start a game (creates BankSystem), then open the bank screen
    await page.evaluate(async () => {
        await window.game.startNewGame();
    });
    await page.waitForFunction(() => window.game.bankSystem && window.game.gameState.bank, null, { timeout: 30_000 });
    const before = await page.evaluate(() => {
        const gs = window.game.gameState;
        gs.money = 2000;
        window.game.screenManager.showScreen('screen-bank');
        window.game.uiUpdater.updateBankScreen();
        return { money: gs.money, savings: gs.bank.savings, loan: gs.bank.loan, score: gs.bank.creditScore };
    });
    await expect(page.locator('#screen-bank')).toBeVisible();

    // The real bank inputs and buttons (main.js handlers). startNewGame's intro
    // flow switches screens on timers, so fire the DOM events directly rather
    // than racing visibility.
    const bankAction = (inputId, buttonId, value) => page.evaluate(([i, b, v]) => {
        document.getElementById(i).value = v;
        document.getElementById(b).click();
    }, [inputId, buttonId, value]);

    await bankAction('bank-deposit-input', 'btn-bank-deposit', '500');
    await expect(page.locator('#bank-savings-balance')).toContainText(String(before.savings + 500));

    // Take a loan and repay it in full: credit score rises by 25 on payoff
    await bankAction('bank-loan-input', 'btn-bank-take-loan', '300');
    await expect(page.locator('#bank-loan-balance')).toContainText('300');
    await bankAction('bank-repay-input', 'btn-bank-repay', '300');
    await expect(page.locator('#bank-loan-balance')).toContainText('$0');

    const after = await page.evaluate(() => {
        const gs = window.game.gameState;
        const bank = window.game.bankSystem;
        const snapshot = {
            money: gs.money,
            savings: gs.bank.savings,
            loan: gs.bank.loan,
            score: gs.bank.creditScore,
            history: gs.bank.transactionHistory.map(t => t.type),
            maxLoan: bank.calculateMaxLoan()
        };
        snapshot.weekly = bank.processWeeklyInterest();
        snapshot.savingsAfterWeek = gs.bank.savings;
        return snapshot;
    });
    expect(after.savings).toBe(before.savings + 500);
    expect(after.money).toBe(before.money - 500);
    expect(after.loan).toBe(0);
    expect(after.score).toBe(before.score + 25);
    expect(after.history.slice(0, 3)).toEqual(['Loan Repayment', 'Loan Taken', 'Deposit']);
    // 0.5% weekly savings interest, Math.round semantics
    expect(after.weekly.savingsInterest).toBe(Math.round(after.savings * 0.005));
    expect(after.savingsAfterWeek).toBe(after.savings + after.weekly.savingsInterest);
    expect(after.weekly.overLimit).toBe(false);
    expect(after.maxLoan).toBeGreaterThan(0);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError|bank/i.test(m))).toEqual([]);
});

test('the ported C++ core API works in the browser', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__DS_CORE__, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const c = window.__DS_CORE__;
        const gs = new c.GameState();
        gs.addMoney(-250);
        gs.setRankIndex(9);
        gs.addReputation(120);
        const restored = new c.GameState();
        restored.fromJSON(gs.toJSON());
        const a = new c.DataGenerator(42);
        const b = new c.DataGenerator(42);
        const breakdown = JSON.parse(a.generateCategoryBreakdown());
        b.generateCategoryBreakdown();
        const scorer = new c.Scorer(7);
        const score = scorer.calculateChartScore('quarterly_sales', 'bar', true, true, true);
        return {
            version: c.getVersion(),
            json: restored.toJSON(),
            pct: breakdown.datasets.Percentage,
            sameSeedSame: a.generateTrendAnalysis() === b.generateTrendAnalysis(),
            reward: new c.Economy().calculateReward(new c.TaskSystem().getBaseReward(4), 5, 15),
            score,
            stars: scorer.getStarsFromScore(score)
        };
    });
    expect(r.version).toBe('1.0.0');
    expect(r.json).toBe('{"money":-150,"reputation":120,"rankIndex":0,"tasksCompleted":0,"perfectScores":0,"totalEarned":0}');
    expect(r.pct.reduce((x, y) => x + y, 0)).toBe(100);
    expect(r.sameSeedSame).toBe(true);
    expect(r.reward).toBe(3510);
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.stars).toBeGreaterThanOrEqual(4);
});

test('chart grading and pay run through the Rust/WASM economy rules', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(async () => { await window.game.startNewGame(); });
    await page.waitForFunction(() => window.game.gameState?.economySystem, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const gs = window.game.gameState;
        const eco = gs.economySystem;
        const before = { totalRatings: gs.totalRatings || 0, ratingSum: gs.ratingSum || 0 };
        const task = {
            name: 'Quarterly sales review', difficulty: 2, potentialReward: 200, timeLimit: 0,
            optimalChartTypes: ['bar'], template: { dataType: 'quarterly_sales' }, boss: { strictness: 1 }
        };
        const good = eco.evaluateChart(task, { type: 'bar', title: 'Q3 sales', showLegend: true, showGrid: true });
        const bad = eco.evaluateChart(task, { type: 'pie', title: '', showLegend: false, showGrid: false });
        const topTier = eco.constructor.topTierAccuracy(
            { name: 'Customer churn', optimalChartTypes: ['pie'] },
            { type: 'pie', title: 'Churn by region', showDataLabels: true, showLegend: true });
        return {
            good, bad, topTier,
            tax: eco.calculateTax(2000),
            daily: eco.getDailyExpenses(),
            ratingsAdded: (gs.totalRatings || 0) - before.totalRatings,
            sumAdded: (gs.ratingSum || 0) - before.ratingSum
        };
    });
    expect(r.good.stars).toBeGreaterThanOrEqual(4);
    expect(r.good.moneyEarned).toBeGreaterThanOrEqual(200);
    expect(r.bad.stars).toBeLessThan(r.good.stars);
    expect(r.ratingsAdded).toBe(2);
    expect(r.sumAdded).toBe(r.good.stars + r.bad.stars);
    expect(r.topTier).toEqual({ score: 100, breakdown: { chartType: 40, readingAid: 20, title: 25, legend: 15 } });
    expect(r.tax).toBe(292);
    expect(r.daily).toBeGreaterThanOrEqual(20);
});

test('licenses, lawyers and audits run through the Rust/WASM legal rules', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(async () => { await window.game.startNewGame(); });
    await page.waitForFunction(() => window.game.gameState?.legalSystem, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const gs = window.game.gameState;
        const legal = gs.legalSystem;
        gs.money = 3000;
        const license = legal.acquireLicense('series_7');
        const again = legal.acquireLicense('series_7');
        const lawyer = legal.hireLawyer('cheap');
        const worse = legal.hireLawyer('cheap');
        const moneyAfter = gs.money;
        legal.legalTrouble = 0;
        const issue = legal.addLegalIssue({ type: 'data_sale', severity: 40 });
        const audit = legal.processWeek(() => 0);
        return { license, again, lawyer, worse, moneyAfter, owned: legal.hasLicense('series_7'), issue, audit, money: gs.money };
    });
    expect(r.license).toEqual({ success: true, message: 'Acquired Series 7 License!' });
    expect(r.again.success).toBe(false);
    expect(r.lawyer).toEqual({ success: true, message: 'Hired cheap lawyer for $500.' });
    expect(r.worse.success).toBe(false);
    expect(r.moneyAfter).toBe(1000);
    expect(r.owned).toBe(true);
    expect(r.issue.severity).toBe(40);
    // 40 trouble x 100 x (1 - 0.2) = 3200, capped by the 1000 in the wallet
    expect(r.audit).toEqual({ audited: true, fine: 1000, legalTrouble: 20 });
    expect(r.money).toBe(0);
});

test('buying a home and collecting rent run through the Rust/WASM housing rules', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(async () => { await window.game.startNewGame(); });
    await page.waitForFunction(() => window.game.gameState?.timeManager, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const game = window.game;
        const gs = game.gameState;
        gs.money = 60000;
        gs.housingLevel = 'apartment';
        gs.lastHousingRentWeek = null;
        const spent = Number(gs.totalSpent) || 0;
        game.handleLocationAction('buy_property');
        const afterBuy = { level: gs.housingLevel, money: gs.money, spent: gs.totalSpent - spent };
        game.handleLocationAction('buy_property'); // a House costs 200,000: refused
        const afterRefusal = { level: gs.housingLevel, money: gs.money };
        game.handleLocationAction('collect_rent');
        const afterRent = gs.money;
        game.handleLocationAction('collect_rent'); // same week: refused
        return { afterBuy, afterRefusal, afterRent, again: gs.money, week: gs.lastHousingRentWeek };
    });
    expect(r.afterBuy).toEqual({ level: 'condo', money: 10000, spent: 50000 });
    expect(r.afterRefusal).toEqual({ level: 'condo', money: 10000 });
    expect(r.afterRent).toBe(10250);
    expect(r.again).toBe(10250);
    expect(Number.isInteger(r.week)).toBe(true);
});

test('crimes, heat and investigations run through the Rust/WASM crime rules', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(async () => { await window.game.startNewGame(); });
    await page.waitForFunction(() => window.game.gameState?.crimeSystem, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const gs = window.game.gameState;
        const crime = gs.crimeSystem;
        const realRandom = Math.random;
        try {
            Object.assign(crime, { heat: 0, crimesCommitted: 0, isUnderInvestigation: false, investigationDays: 0 });
            gs.money = 2000;
            Math.random = () => 0.99; // the roll clears every risk
            const hidden = crime.commitCrime('rathole', 1000);
            const afterHide = { money: gs.money, heat: crime.heat, crimes: crime.crimesCommitted };
            Math.random = () => 0; // the roll fails every risk
            const caught = crime.commitCrime('fabricate_data');
            const afterCaught = { heat: crime.heat, investigating: crime.isUnderInvestigation };
            crime.heat = 90;
            crime.triggerInvestigation();
            const days = [crime.processDay(), crime.processDay(), crime.processDay()];
            return { hidden, afterHide, caught, afterCaught, days, unknown: crime.commitCrime('arson') };
        } finally {
            Math.random = realRandom;
        }
    });
    expect(r.hidden).toMatchObject({ success: true, profit: 200, heatGained: 10 });
    expect(r.afterHide).toEqual({ money: 1200, heat: 10, crimes: 1 });
    expect(r.caught).toMatchObject({ success: false, caught: true, heatGained: 60 });
    expect(r.afterCaught).toEqual({ heat: 70, investigating: false });
    // 90 heat cools 5/day: below 80 by the time the investigation is 3 days old, so no arrest
    expect(r.days).toEqual([{}, {}, {}]);
    expect(r.unknown).toEqual({ success: false, message: 'Unknown crime.' });
});

test('courses, exams and degrees run through the Rust/WASM education rules', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(async () => { await window.game.startNewGame(); });
    await page.waitForFunction(() => window.game.gameState?.educationSystem, null, { timeout: 30_000 });
    const r = await page.evaluate(() => {
        const gs = window.game.gameState;
        const edu = gs.educationSystem;
        const EducationSystem = edu.constructor;
        edu.fromJSON({ completedCourses: [], degrees: {} });
        gs.money = 1200;
        const rep0 = Number(gs.reputation) || 0;
        const blocked = edu.canEnroll('ml_intro');
        const first = edu.enroll('python_101');
        edu.completeCourse('python_101');
        const second = edu.enroll('sql_101');
        edu.completeCourse('sql_101');
        return {
            blocked, first, second,
            money: gs.money,
            repGained: (Number(gs.reputation) || 0) - rep0,
            bootcamp: edu.hasDegree('bootcamp'),
            questions: edu.courses.python_101.questions.length,
            passMark: EducationSystem.requiredCorrect(3)
        };
    });
    expect(r.blocked).toEqual({ success: false, message: 'Prerequisites not met: Python 101, SQL Fundamentals.' });
    expect(r.first).toEqual({ success: true, message: 'Enrolled in Python 101. Good luck!' });
    expect(r.second.success).toBe(true);
    // 1200 - 500 + 100 - 500 + 100 (tuition, then each course's reward)
    expect(r.money).toBe(400);
    // 10 + 10 per course, 25 for the bootcamp degree
    expect(r.repGained).toBe(45);
    expect(r.bootcamp).toBe(true);
    expect(r.questions).toBe(3);
    expect(r.passMark).toBe(2);
});

test('portfolio entries and the portfolio modal run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const entry = core.portfolioMakeEntry({
            taskId: 'ds_0021', taskName: 'Loan Default Risk', domain: 'finance',
            difficulty: 8.2, stars: 9, chartAppropriateness: 88.4, visualClarity: 77.6,
            dataAccuracy: 90, rawScore: 84.2, moneyEarned: 350, day: 12, submittedAt: 1000
        });
        return {
            version: core.portfolioSchemaVersion(),
            max: core.portfolioMaxEntries(),
            stars: entry.stars,
            scores: entry.scores,
            action: core.portfolioMigrationAction(0, true),
            keep: core.portfolioKeepFrom(103),
            stats: core.portfolioStats({ stars: [5, 4, 4], domains: [null, null, null] })
        };
    });
    expect(r.version).toBe(1);
    expect(r.max).toBe(100);
    expect(r.stars).toBe(5);
    expect(r.scores).toEqual({ chartAppropriateness: 88, visualClarity: 78, dataAccuracy: 90, rawScore: 84 });
    expect(r.action).toBe('upgrade');
    expect(r.keep).toBe(3);
    expect(r.stats).toEqual({ count: 3, averageStars: 4.3, fiveStar: 1 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('career ladder, reach, pay and reputation run through the Rust/WASM job rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            level: core.jobLevelIndex(350, [0, 100, 300, 600]),
            qualifying: Array.from(core.jobQualifying(150, [0, 100, 300])),
            reach: core.jobInReach(4, 20, 0),
            skill: core.jobSkillFactor([50, 200]),
            pay: core.jobPay(50, 0.5, 1, 1),
            xp: core.jobXpGain(5, 0.5),
            repFor: core.jobReputationFor(3, undefined),
            repOwed: core.jobReputationOwed(15, 0.5)
        };
    });
    expect(r.level).toBe(2);
    expect(r.qualifying).toEqual([0, 1]);
    expect(r.reach).toBe(true);
    expect(r.skill).toBeCloseTo(1, 12);
    expect(r.pay).toBe(25);
    expect(r.xp).toBe(2);
    expect(r.repFor).toBe(15);
    expect(r.repOwed).toBe(8);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('work rewards run through the Rust/WASM bookkeeping rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const pay = core.workRewardGrant(50, 0, 10, 5, 100, 0);
        const loss = core.workRewardGrant(-20, -50, 100, 5, 100, 20);
        return { pay, loss };
    });
    expect(r.pay.money).toBe(50);
    expect(r.pay.setMoney).toBe(60);
    expect(r.pay.setWeeklyIncome).toBe(55);
    expect(r.pay.setTotalEarned).toBe(150);
    expect(r.loss.setWeeklyIncome).toBeNull();
    expect(r.loss.setReputation).toBe(0);
    expect(r.loss.reputation).toBe(-20);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('achievement unlocks run through the Rust/WASM milestone rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const base = {
            tasksCompleted: 1, rankIndex: 0, perfectScores: 0, totalEarned: 10000,
            completedProjects: 0, relationships: [79.9, 80], crimesCommitted: 0, totalDays: 364
        };
        return {
            all: core.achievementsNewlyEarned(base, []),
            skipHave: core.achievementsNewlyEarned(base, ['first_task']),
            top: core.achievementsNewlyEarned({ ...base, rankIndex: 6 }, [])
        };
    });
    expect(r.all).toEqual(['first_task', 'earned_10k', 'close_friend']);
    expect(r.skipHave).toEqual(['earned_10k', 'close_friend']);
    expect(r.top).toEqual(['first_task', 'first_promotion', 'earned_10k', 'close_friend', 'chief_data_officer']);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('calendar, energy and save loading run through the Rust/WASM time rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const cal = { timeSlot: 0, day: 30, dayOfWeek: 6, month: 11, year: 2, totalDays: 13, energy: 20, maxEnergy: 100 };
        const step = core.timeAdvanceDay(cal);
        return {
            step,
            use: core.timeUseEnergy(50, 100, 30),
            short: core.timeUseEnergy(10, 100, 30),
            load: core.timeLoad({ timeSlot: 99, day: 0, dayOfWeek: NaN, month: 3.7, year: -2, totalDays: 0, maxEnergy: 0, energy: 500 }),
            status: core.timeActionStatus(2, 3, 100, 0)
        };
    });
    expect(r.step.calendar.day).toBe(1);
    expect(r.step.calendar.month).toBe(0);
    expect(r.step.calendar.year).toBe(3);
    expect(r.step.monthRolled).toBe(true);
    expect(r.step.yearRolled).toBe(true);
    expect(r.step.newWeek).toBe(Math.floor(14 / 7));
    expect(r.use).toEqual({ status: 'ok', energy: 20 });
    expect(r.short.status).toBe('short');
    expect(r.load.timeSlot).toBe(5);
    expect(r.load.day).toBe(1);
    expect(r.load.energy).toBe(1);
    expect(r.status).toBe('time');
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('character XP, ethics and bonuses run through the Rust/WASM stat rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            next: core.characterXpForNextLevel(100, 1),
            align: [core.characterAlignment(31), core.characterAlignment(0), core.characterAlignment(-31)],
            ethics: core.characterModifyEthics(95, 20),
            xp: core.characterAddExperience(0, 10, 100, 100, 1000),
            capped: core.characterAddExperience(0, 2, 2, 100, 1e6),
            bonuses: core.characterTotalBonuses(10, 10, 10, 10, 10, 10),
            start: core.characterStartingStat(7.5, 100),
            effectRate: core.characterEffectValue(2, 5, false),
            effectThreshold: core.characterEffectValue(2, 5, true),
            met: [core.characterThresholdMet(10, 10), core.characterThresholdMet(10, 9)],
            gain: core.characterTrainingGain(2, 100)
        };
    });
    expect(r.effectRate).toBe(10);
    expect(r.effectThreshold).toBe(2);
    expect(r.met).toEqual([true, false]);
    expect(r.gain).toBe(40);
    expect(r.next).toBe(110);
    expect(r.align).toEqual(['good', 'neutral', 'evil']);
    expect(r.ethics).toBe(100);
    expect(r.xp.leveled).toBe(true);
    expect(r.capped.level).toBe(2);
    expect(r.bonuses.workSlots).toBe(6);
    expect(r.bonuses.maxEnergy).toBe(110);
    expect(r.start).toBe(8);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('project idle reminders and work ticks run through the Rust/WASM project rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            remind: core.projectIdleCheck(13, 10, 10, NaN).remind,
            quiet: core.projectIdleCheck(12, 10, 10, NaN).remind,
            fallback: core.projectIdleCheck(20, NaN, 15, NaN).idleDays,
            work: core.projectStageWork(2, 1, 0, 0, 2, 1.5),
            bugged: core.projectBuggedWork(10, true),
            bugChance: core.projectBugChance(0.3, 0.5),
            carry: core.projectStageCarry(12, 10, 100),
            meets: [core.projectRequirementMet(true, 5, 5), core.projectRequirementMet(true, 5, 4)]
        };
    });
    expect(r.carry).toBe(2);
    expect(r.meets).toEqual([true, false]);
    expect(r.remind).toBe(true);
    expect(r.quiet).toBe(false);
    expect(r.fallback).toBe(5);
    expect(r.work).toBe(9);
    expect(r.bugged).toBe(5);
    expect(r.bugChance).toBe(0);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract progress, early bonus and reputation run through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const step = core.contractWorkStep(8, 2, 10);
        return {
            complete: step.complete,
            percent: step.percent,
            finished: core.contractWorkFinished(9, 10),
            early: core.contractEarlyBonus(1000, core.contractDaysEarly(15, 10), 10),
            rep: core.contractReputationReward(3.9)
        };
    });
    expect(r.complete).toBe(true);
    expect(r.percent).toBe(100);
    expect(r.finished).toBe(false);
    expect(r.early).toBeCloseTo(50, 9);
    expect(r.rep).toBe(39);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract acceptance and bonus checks run through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            short: core.contractNotBelow(2, 5),
            equal: core.contractNotBelow(5, 5),
            quality: core.contractPerfectQuality(70, 65),
            deadline: core.contractAcceptDeadline(4, 6)
        };
    });
    expect(r.short).toBe(false);
    expect(r.equal).toBe(true);
    expect(r.quality).toBe(true);
    expect(r.deadline).toBe(10);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('project completion reputation and data points run through the Rust/WASM project rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            rep: core.projectReputationChange(3, -4),
            points: core.projectDataPoints(2, 3)
        };
    });
    expect(r.rep).toBe(22);
    expect(r.points).toBe(16);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('bonus multiplier range runs through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return [core.contractMultiplierInRange(5), core.contractMultiplierInRange(5.5), core.contractMultiplierInRange(NaN)];
    });
    expect(r).toEqual([true, false, false]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('CommonUtils numeric helpers run through the Rust/WASM utils rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            clamped: core.utilsClamp(5, 0, 3),
            mapped: core.utilsMapRange(5, 0, 10, 0, 100),
            duration: core.utilsFormatDuration(125000),
            negInf: core.utilsFormatDuration(-Infinity)
        };
    });
    expect(r.clamped).toBe(3);
    expect(r.mapped).toBe(50);
    expect(r.duration).toBe('2m 5s');
    expect(r.negInf).toBe('-Infinitys');
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract bonus amount runs through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return [core.contractBonusAmount(200, 2.5), core.contractBonusAmount(200, 5.5), core.contractBonusAmount(200, NaN)];
    });
    expect(r).toEqual([500, 0, 0]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('ValidationUtils number predicates run through the Rust/WASM utils rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return [core.utilsIsPositive(0.5), core.utilsIsPositive(-0), core.utilsIsNonNegative(-0), core.utilsIsInRange(3, 0, 5), core.utilsIsInRange(6, 0, 5)];
    });
    expect(r).toEqual([true, false, true, true, false]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract payout sums base, met bonuses and early bonus through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const p = core.contractPayout(100, new Float64Array([0.5, 1]), new Uint8Array([1, 0]), 10);
        return { total: p.total, amounts: Array.from(p.bonusAmounts) };
    });
    expect(r.total).toBe(160);
    expect(r.amounts).toEqual([50, 0]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract work amount runs through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return [
            core.contractWorkAmount(10, true, 2, 0.5, 0.1),
            core.contractWorkAmount(10, false, 1, 0, NaN),
            core.contractWorkAmount(-4, false, 1, 0, NaN)
        ];
    });
    expect(r).toEqual([{ amount: 10, bugged: true }, { amount: 10, bugged: false }, { amount: 0, bugged: false }]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('project work tick advances progress and completes the stage through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return core.projectWorkTick({
            workPower: 10, aiBonus: 0, creativityWork: 0, intelligenceWork: 0,
            hardwareMultiplier: 1, libraryMultiplier: 1, isCleaningStage: false, roll: NaN,
            bugChance: 0, stageProgress: 40, totalProgress: 100, maxProgress: 50
        });
    });
    expect(r.effectiveWork).toBe(10);
    expect(r.bugged).toBe(false);
    expect(r.stageProgress).toBe(50);
    expect(r.totalProgress).toBe(110);
    expect(r.stageComplete).toBe(true);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('contract bonus conditions decide through the Rust/WASM contract rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const base = { value: 50, achieved: false, quality: NaN, skillValue: NaN, hasSkillStats: false, reputation: 0 };
        return [
            core.contractBonusConditionMet({ ...base, kind: 'reputation_threshold', reputation: 60 }),
            core.contractBonusConditionMet({ ...base, kind: 'reputation_threshold', reputation: NaN }),
            core.contractBonusConditionMet({ ...base, kind: 'perfect_quality', value: 90, achieved: true }),
            core.contractBonusConditionMet({ ...base, kind: 'skill_requirement', skillValue: 60, hasSkillStats: true }),
            core.contractBonusConditionMet({ ...base, kind: 'skill_requirement', skillValue: 60, hasSkillStats: false }),
            core.contractBonusConditionMet({ ...base, kind: 'early_completion' })
        ];
    });
    expect(r).toEqual([true, false, true, true, false, false]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('library effects run through the Rust/WASM library rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const base = { owned: [], isStaticScrape: false, isCleaning: false, creativityBase: 3, required: [] };
        return {
            pandas: core.libraryEffects({ ...base, owned: ['lib_pandas'], isCleaning: true }).stageWorkMultiplier,
            regex: core.libraryEffects({ ...base, owned: ['lib_regex'] }).cleaningBugChance,
            pytorch: core.libraryEffects({ ...base, owned: ['lib_pytorch'] }).effectiveCreativity,
            missing: core.libraryEffects({ ...base, required: ['lib_soup'] }).requirementMet
        };
    });
    expect(r.pandas).toBe(1.2);
    expect(r.regex).toBe(0.1);
    expect(r.pytorch).toBe(5);
    expect(r.missing).toBe(false);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('stock price step runs through the Rust/WASM stock rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const base = { oldPrice: 100, baseTrend: 0, sectorEffect: 0, correlationEffect: 0, worldEventEffect: 0, volatility: 0, volatilityMultiplier: 1, noiseRoll: 0.5, volumeRoll: 0 };
        return {
            flat: core.stockStep(base),
            floor: core.stockStep({ ...base, baseTrend: -2 }).price
        };
    });
    expect(r.flat.price).toBe(100);
    expect(r.flat.lastChange).toBe(0);
    expect(r.floor).toBe(0.01);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('AI training and stage modifiers run through the Rust/WASM AI rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const train = core.aiTrain({ dataPoints: 10, trainingMultiplier: 1, xp: 0, level: 1, xpToNextLevel: 100 });
        return {
            gained: train.xpGained,
            levels: train.levelsGained,
            nextThreshold: train.xpToNextLevel,
            power: core.aiProcessingPower(2, 3),
            cleaning: core.aiStageModifiers({ rating: 4, isCleaning: true, isModeling: false })
        };
    });
    expect(r.gained).toBe(100);
    expect(r.levels).toBe(1);
    expect(r.nextThreshold).toBe(150);
    expect(r.power).toBe(9);
    expect(r.cleaning).toEqual({ work: 4, errorCut: 0.08 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Hardware totals run through the Rust/WASM hardware rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const part = {
            cooling: 1, noise: 10, noiseDampening: 2, aesthetics: 3, style: 5, powerDraw: 100,
            productivity: 1.2, stockProductivity: 1.0, reliability: 0
        };
        return core.hardwareTotals({ parts: [part] });
    });
    expect(r.aesthetics).toBe(8);
    expect(r.effectiveNoise).toBe(8);
    expect(r.thermalBudget).toBe(80);
    expect(r.overheating).toBe(true);
    expect(r.productivity).toBeCloseTo(0.96, 10);
    expect(r.reliability).toBe(1);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('E-commerce weekly sales run through the Rust/WASM week rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return core.ecommerceWeek({ prices: [5, 2], inventory: [4, 50], marketingBudget: 0, reputation: 0 });
    });
    expect(r.sales).toBe(20);
    expect(r.sold).toEqual([4, 10]);
    expect(r.unitsSold).toBe(14);
    expect(r.revenue).toBe(40);
    expect(r.remainingInventory).toEqual([0, 40]);
    expect(r.expenses).toBe(100);
    expect(r.profit).toBe(-60);
    expect(r.reputation).toBe(1);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('World evolution climate and business health run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            recession: core.worldClimateStep({ week: 20, roll: 0.8 }).climate,
            quiet: core.worldClimateStep({ week: 7, roll: 0.1 }).climate,
            health: core.worldBusinessHealthStep({ climate: 'recession', businessType: 'startup', health: 25, employees: 100, roll: 0 })
        };
    });
    expect(r.recession).toBe('recession');
    expect(r.quiet).toBeNull();
    expect(r.health.health).toBe(10);
    expect(r.health.closes).toBe(false);
    expect(r.health.layoffEligible).toBe(true);
    expect(r.health.layoffs).toBe(10);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Unemployment rate runs through the Rust/WASM world rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const rate = await page.evaluate(() => window.__DS_CORE__.worldUnemploymentRate({
        businesses: [{ employees: 200, closed: true, spawned: false }, { employees: 50, closed: false, spawned: true }],
        laidOff: 100
    }));
    expect(rate).toBeCloseTo(7.5, 10);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Environment selections run through the Rust/WASM environment rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            weather: core.environmentWeightedIndex({ weights: [1, 3], unitRoll: 0.5 }),
            band: core.environmentTimeSlot({ hour: 9, slots: [[6, 7], [9, 10]] }),
            missBand: core.environmentTimeSlot({ hour: 3, slots: [[6, 7], [9, 10]] }),
            passes: core.environmentEventPasses({ roll: 0.1, chance: 0.25 }),
            fails: core.environmentEventPasses({ roll: 0.25, chance: 0.25 }),
            event: core.environmentEventIndex({ roll: 0.99, count: 4 })
        };
    });
    expect(r.weather).toBe(1);
    expect(r.band).toBe(1);
    expect(r.missBand).toBeNull();
    expect(r.passes).toBe(true);
    expect(r.fails).toBe(false);
    expect(r.event).toBe(3);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('News event probability runs through the Rust/WASM news rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            table: core.newsRollProbability({ probability: 0.3, scaledByCompetition: false, competition: 100 }),
            doubled: core.newsRollProbability({ probability: 0.04, scaledByCompetition: true, competition: 100 }),
            capped: core.newsRollProbability({ probability: 0.9, scaledByCompetition: true, competition: 100 })
        };
    });
    expect(r.table).toBe(0.3);
    expect(r.doubled).toBeCloseTo(0.08, 10);
    expect(r.capped).toBe(1);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Relationship changes run through the Rust/WASM relationship rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            betrayal: core.relationshipChange({
                action: 'betrayal', npcType: 'friend', personality: '', romanceMinEthics: NaN,
                ethics: 50, currentRel: 80, daysSinceLastTalk: 0, debt: 0
            }),
            gain: core.relationshipEmotionalModifier({ change: 10, trust: 100, fear: 0, anger: 0 }),
            loss: core.relationshipEmotionalModifier({ change: -10, trust: 0, fear: 0, anger: 50 })
        };
    });
    expect(r.betrayal).toBe(-30);
    expect(r.gain).toBe(15);
    expect(r.loss).toBe(-15);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Day phase for a slot runs through the Rust/WASM day-phase rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            early: core.dayPhaseForSlot(0),
            afternoon: core.dayPhaseForSlot(2),
            evening: core.dayPhaseForSlot(4),
            night: core.dayPhaseForSlot(5),
            nan: core.dayPhaseForSlot(NaN)
        };
    });
    expect(r.early).toBe('morning');
    expect(r.afternoon).toBe('afternoon');
    expect(r.evening).toBe('evening');
    expect(r.night).toBe('night');
    expect(r.nan).toBeNull();
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Jealousy steps run through the Rust/WASM jealousy rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            inc: core.jealousyIncrease({ current: 45, amount: 10 }),
            cap: core.jealousyIncrease({ current: 95, amount: 20 }),
            red: core.jealousyReduce({ current: 52, amount: 3 }),
            floor: core.jealousyReduce({ current: 1, amount: 2 })
        };
    });
    expect(r.inc).toEqual({ newLevel: 55, crossedRelationshipHit: true, crossedStopTalking: false });
    expect(r.cap.newLevel).toBe(100);
    expect(r.red).toEqual({ newLevel: 49, calmed: true });
    expect(r.floor.newLevel).toBe(0);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Roommate rent split runs through the Rust/WASM rent rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            even: core.roommateRentSplit({ total: 1000, rentSplit: 0.5 }),
            clamped: core.roommateRentSplit({ total: 100, rentSplit: 2 }),
            rounded: core.roommateRentSplit({ total: 33.33, rentSplit: 0.5 }).roundedPlayer,
            nan: core.roommateRentSplit({ total: 100, rentSplit: NaN }).player
        };
    });
    expect(r.even).toEqual({ player: 500, roommate: 500, roundedPlayer: 500 });
    expect(r.clamped.player).toBe(100);
    expect(r.rounded).toBe(17);
    expect(r.nan).toBe(50);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Romance score clamp and divorce cost run through the Rust/WASM romance rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            high: core.romanceClampScore(900),
            low: core.romanceClampScore(-10),
            mid: core.romanceClampScore(250),
            divorce: core.romanceDivorceCost(1001),
            negative: core.romanceDivorceCost(-400)
        };
    });
    expect(r.high).toBe(500);
    expect(r.low).toBe(0);
    expect(r.mid).toBe(250);
    expect(r.divorce).toBe(250);
    expect(r.negative).toBe(0);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Project bonus runs through the Rust/WASM romance project rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            low: core.romanceProjectBonus({ difficulty: 1, fieldMatch: false }),
            top: core.romanceProjectBonus({ difficulty: 10, fieldMatch: true }),
            clamped: core.romanceProjectBonus({ difficulty: 99, fieldMatch: false })
        };
    });
    expect(r.low).toBe(1.3);
    expect(r.top).toBe(1.85);
    expect(r.clamped).toBe(1.75);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Romance milestones run through the Rust/WASM milestone rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            dating: core.romanceMilestones({ points: 50, stage: 'none', wasProposable: false }),
            propose: core.romanceMilestones({ points: 100, stage: 'dating', wasProposable: false }),
            again: core.romanceMilestones({ points: 120, stage: 'dating', wasProposable: true })
        };
    });
    expect(r.dating).toEqual({ canStartDating: true, canPropose: false, proposeUnlocked: false });
    expect(r.propose).toEqual({ canStartDating: false, canPropose: true, proposeUnlocked: true });
    expect(r.again.proposeUnlocked).toBe(false);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Date gate runs through the Rust/WASM romance date rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            broke: core.romanceDateGate({ money: 10, cost: 20, energy: null, energyCost: 10 }),
            tired: core.romanceDateGate({ money: 100, cost: 20, energy: 5, energyCost: 10 }),
            ok: core.romanceDateGate({ money: 100, cost: 20, energy: null, energyCost: 10 })
        };
    });
    expect(r.broke).toBe('cannot_afford');
    expect(r.tired).toBe('too_tired');
    expect(r.ok).toBe('ok');
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Relationship stage index runs through the Rust/WASM stage rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            stranger: core.relationshipStageIndex(19.9),
            friendly: core.relationshipStageIndex(20),
            closeFriend: core.relationshipStageIndex(100),
            nan: core.relationshipStageIndex(NaN)
        };
    });
    expect(r.stranger).toBe(0);
    expect(r.friendly).toBe(1);
    expect(r.closeFriend).toBe(4);
    expect(r.nan).toBe(0);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Breakdown triggers run through the Rust/WASM breakdown rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            betrayal: core.breakdownTriggers({ cause: 'betrayal', delta: 0, beforeDrop: 0, afterDrop: 0, beforeLevel: null, level: 50 }),
            drop: core.breakdownTriggers({ cause: '', delta: -5, beforeDrop: 4, afterDrop: 12, beforeLevel: 60, level: 55 }),
            low: core.breakdownTriggers({ cause: '', delta: -3, beforeDrop: 0, afterDrop: 0, beforeLevel: 21, level: 18 }),
            none: core.breakdownTriggers({ cause: '', delta: 2, beforeDrop: 0, afterDrop: 0, beforeLevel: 40, level: 42 })
        };
    });
    expect(r.betrayal).toEqual(['betrayal']);
    expect(r.drop).toEqual(['relationship_drop']);
    expect(r.low).toEqual(['low_relationship']);
    expect(r.none).toEqual([]);
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Dialogue comparisons run through the Rust/WASM comparison rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            gt: core.dialogueCompare('>', 41, 40),
            gtEq: core.dialogueCompare('>=', 40, 40),
            lt: core.dialogueCompare('<', 40, 40),
            eq: core.dialogueCompare('==', 3, 3)
        };
    });
    expect(r).toEqual({ gt: true, gtEq: true, lt: false, eq: true });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Recent net loss runs through the Rust/WASM loss rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            loss: core.recentNetLoss([-5, -3]),
            partial: core.recentNetLoss([-5, 3]),
            gain: core.recentNetLoss([5, -3]),
            empty: core.recentNetLoss([])
        };
    });
    expect(r).toEqual({ loss: 8, partial: 2, gain: 0, empty: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Boss satisfaction change and clamp run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            hard: core.bossSatisfactionChange(90, true, 90),
            easyFail: core.bossSatisfactionChange(40, false, 50),
            unknown: core.bossSatisfactionChange(90, true, NaN),
            capped: core.bossSatisfactionAfter(95, 15),
            floored: core.bossSatisfactionAfter(5, -25)
        };
    });
    expect(r).toEqual({ hard: 21, easyFail: -25, unknown: 15, capped: 100, floored: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Boss difficulty and deadline run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            difficulty: core.bossDifficulty(50),
            capped: core.bossDifficulty(200),
            deadline: core.bossDeadlineDays(50, 3, 50),
            floored: core.bossDeadlineDays(100, 30, 50)
        };
    });
    expect(r).toEqual({ difficulty: 55, capped: 100, deadline: 4.5, floored: 1 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Task difficulty by rank and potential reward run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            rank0: core.taskDifficultyForRank(0),
            rank6: core.taskDifficultyForRank(6),
            rank9: core.taskDifficultyForRank(9),
            reward: core.taskPotentialReward(1, 5)
        };
    });
    expect(r).toEqual({ rank0: 1, rank6: 9.7, rank9: 9.7, reward: 200 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Boss feedback after a chart task runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            great: Array.from(core.workBossAfterTask(5, 50, 20)),
            poor: Array.from(core.workBossAfterTask(2, 50, 20)),
            middling: Array.from(core.workBossAfterTask(3, 50, 20)),
            capped: Array.from(core.workBossAfterTask(5, 99, 99))
        };
    });
    expect(r).toEqual({ great: [53, 30], poor: [49, 20], middling: [50, 20], capped: [100, 100] });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Company task progress runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            partial: core.companyTaskProgress(10, 4, 2, 5),
            capped: core.companyTaskProgress(10, 0, 1, 50),
            notStarted: core.companyTaskProgress(3, 9, 2, 10)
        };
    });
    expect(r).toEqual({ partial: 15, capped: 100, notStarted: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Effective company productivity runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            neutral: core.companyEffectiveProductivity(40, 50),
            unhappy: core.companyEffectiveProductivity(40, 0),
            happy: core.companyEffectiveProductivity(40, 100)
        };
    });
    expect(r).toEqual({ neutral: 40, unhappy: 20, happy: 60 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Company weekly satisfaction and retainer run through the Rust/WASM rules', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            up: core.companySatisfactionStep(50, 5),
            down: core.companySatisfactionStep(3, -10),
            full: core.companySatisfactionStep(98, 5),
            retainer: core.companyRetainerRevenue(5000, 100),
            halfRetainer: core.companyRetainerRevenue(5000, 50)
        };
    });
    expect(r).toEqual({ up: 55, down: 0, full: 100, retainer: 1250, halfRetainer: 625 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Company hiring salary runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            base: core.companyHireSalary(new Float64Array(7), 0),
            skilled: core.companyHireSalary(new Float64Array([1, 2, 0, 0, 0, 0, 0]), 2),
            star: core.companyHireSalary(new Float64Array([5, 0, 0, 0, 0, 0, 0]), 0)
        };
    });
    expect(r).toEqual({ base: 500, skilled: 900, star: 1000 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Company hiring productivity runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            points: core.companyHireProductivity(new Float64Array(7), 16, 5),
            average: core.companyHireProductivity(new Float64Array([7, 7, 7, 7, 7, 7, 7]), 0, 5),
            floor: core.companyHireProductivity(new Float64Array(7), 0, 5),
            cap: core.companyHireProductivity(new Float64Array([100, 100, 100, 100, 100, 100, 100]), 0, 5)
        };
    });
    expect(r).toEqual({ points: 8, average: 7, floor: 5, cap: 100 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Event calendar absolute day runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            first: core.eventAbsoluteDay(1, 0, 1),
            mid: core.eventAbsoluteDay(2, 3, 15),
            floor: core.eventAbsoluteDay(-4, 0, 1)
        };
    });
    expect(r).toEqual({ first: 1, mid: 465, floor: 1 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Event day of year splits into month and day through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        const split = d => Array.from(core.eventDayOfYearToDate(d));
        return { start: split(0), monthOne: split(42), wrap: split(365), clamp: split(-5) };
    });
    expect(r).toEqual({ start: [0, 1], monthOne: [1, 13], wrap: [0, 6], clamp: [0, 1] });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Recurring event day runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            ahead: core.eventNextRecurringDay(3, 1, 1),
            passed: core.eventNextRecurringDay(0, 1, 100),
            nanStart: core.eventNextRecurringDay(2, 5, NaN)
        };
    });
    expect(r).toEqual({ ahead: 91, passed: 361, nanStart: 65 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('NPC daily availability runs through the Rust/WASM hash', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return {
            key: core.eventNpcAvailable('npc:5', 0.5),
            hashed: core.eventNpcAvailable('a', 0.98),
            none: core.eventNpcAvailable('a', 0)
        };
    });
    expect(r).toEqual({ key: expect.any(Boolean), hashed: true, none: false });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('NPC availability merge runs through the Rust/WASM min', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { lower: core.eventNpcAvailabilityMerge(0.5, 0.3), keep: core.eventNpcAvailabilityMerge(0.2, 0.9) };
    });
    expect(r).toEqual({ lower: 0.3, keep: 0.2 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Stock event sizing runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { crash0: core.eventCrashSeverity(0), crash_half: core.eventCrashSeverity(0.5), bull_half: core.eventBullBoost(0.5) };
    });
    expect(r).toEqual({ crash0: 20, crash_half: 45, bull_half: 25 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Stock event day pick runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { start: core.eventRandomDay(0), half: core.eventRandomDay(0.5), last: core.eventRandomDay(0.999999) };
    });
    expect(r).toEqual({ start: 0, half: 182, last: 364 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Paper gain rounding runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { gain: core.crimePaperGain(10, 12.5, 4), loss: core.crimePaperGain(20, 15, 2), cents: core.crimePaperGain(1, 1.0051, 1) };
    });
    expect(r).toEqual({ gain: 10, loss: -10, cents: 0.01 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('IDE project payout runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { pay: core.ideProjectPay(100, 0.75), xp: core.ideXpPerSkill(3, 0.8, 2), cap: core.ideQualityCap(1.3) };
    });
    expect(r).toEqual({ pay: 75, xp: 12, cap: 1 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('AI level thresholds run through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { next: core.aiNextThreshold(100), lvl1: core.aiThresholdForLevel(1), lvl3: core.aiThresholdForLevel(3) };
    });
    expect(r).toEqual({ next: 150, lvl1: 100, lvl3: 225 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('AI training epoch count runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { half: core.aiEpochForProgress(50, 8), nearly: core.aiEpochForProgress(99, 8), none: core.aiEpochForProgress(0, 8) };
    });
    expect(r).toEqual({ half: 4, nearly: 7, none: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('GitHub issue stat gain runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { rounded: core.githubStatGain(6.67), half: core.githubStatGain(2.5), floor: core.githubStatGain(0.2) };
    });
    expect(r).toEqual({ rounded: 7, half: 3, floor: 1 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Rank progress runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { mid: core.rankProgress(50, 0, 200), below: core.rankProgress(-10, 0, 200), above: core.rankProgress(300, 0, 200) };
    });
    expect(r).toEqual({ mid: 25, below: 0, above: 100 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Portfolio profit percent runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { margin: core.portfolioProfitPercent(25, 100), thirds: core.portfolioProfitPercent(1, 3), none: core.portfolioProfitPercent(50, 0) };
    });
    expect(r).toEqual({ margin: 25, thirds: 33.33, none: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('IDE project cooldown runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { mid: core.ideCooldownRemaining(10, 7, 12), done: core.ideCooldownRemaining(10, 7, 30) };
    });
    expect(r).toEqual({ mid: 5, done: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Mood boost energy cap runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { room: core.environmentEnergyAfterBoost(50, 100, 10), capped: core.environmentEnergyAfterBoost(95, 100, 10) };
    });
    expect(r).toEqual({ room: 60, capped: 100 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Breakdown answer window clamp runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { low: core.breakdownClampQte(2, 3, 30), mid: core.breakdownClampQte(12.5, 3, 30), high: core.breakdownClampQte(45, 3, 30) };
    });
    expect(r).toEqual({ low: 3, mid: 12.5, high: 30 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Player age from the day count runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { first: core.playerAge(22, 1), yearOn: core.playerAge(22, 366), before: core.playerAge(22, 0) };
    });
    expect(r).toEqual({ first: 22, yearOn: 23, before: 22 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Gift gain rounding runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { quarter: core.giftGainRounded(2.25), negative: core.giftGainRounded(-1.04), whole: core.giftGainRounded(3) };
    });
    expect(r).toEqual({ quarter: 2.3, negative: -1, whole: 3 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Heat meter clamp runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { floored: core.heatDisplay(42.9), low: core.heatDisplay(-3), high: core.heatDisplay(250) };
    });
    expect(r).toEqual({ floored: 42, low: 0, high: 100 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Bank available credit runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { neutral: core.creditAvailableFormula(0, 500, 200), rep: core.creditAvailableFormula(5, 500, 0), floor: core.creditAvailableFormula(0, 500, 5000) };
    });
    expect(r).toEqual({ neutral: 800, rep: 1500, floor: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('Stage fill percentage runs through the Rust/WASM rule', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { quarter: core.stagePercent(25, 100), capped: core.stagePercent(150, 100), none: core.stagePercent(10, 0) };
    });
    expect(r).toEqual({ quarter: 25, capped: 100, none: 0 });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

test('libraryRankMet WASM export compares rank against requirement (#3078)', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.goto('/');
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    const r = await page.evaluate(() => {
        const core = window.__DS_CORE__;
        return { open: core.libraryRankMet(0, 1), locked: core.libraryRankMet(2, 4), edge: core.libraryRankMet(3, 4) };
    });
    expect(r).toEqual({ open: true, locked: false, edge: true });
    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});
