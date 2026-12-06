/**
 * Career portfolio: a durable record of every scored chart submission
 * (#2715), versioned so later formats can migrate old saves (#2717).
 * Saved with the game (GameState.toJSON), so it survives reloads and travels
 * with exported saves. IndexedDB storage is tracked separately in #2714.
 *
 * The rules (schema version, migration decision, stars/score rounding, the
 * list cap, filtering, domains, stats) run in Rust (crates/ds-core/src/portfolio.rs).
 * This module coerces the loosely typed saved and submitted values the way the
 * original did, keeps the chart config (any JS value), assembles the entry in
 * its saved key order, and renders the modal.
 */
import {
    portfolioSchemaVersion, portfolioMaxEntries, portfolioMigrationAction, portfolioMakeEntry,
    portfolioKeepFrom, portfolioFilterIndexes, portfolioDomains as coreDomains, portfolioStats as coreStats
} from '../wasm/core.js';

export const PORTFOLIO_SCHEMA_VERSION = portfolioSchemaVersion();
export const PORTFOLIO_MAX = portfolioMaxEntries();

const CHART_FIELDS = ['type', 'palette', 'showLegend', 'showGrid', 'showDataLabels', 'title'];

function pickChartConfig(cfg) {
    const out = {};
    for (const key of CHART_FIELDS) {
        if (cfg && cfg[key] !== undefined) out[key] = cfg[key];
    }
    return out;
}

/** Build a portfolio entry from a scored submission. */
export function makePortfolioEntry(task, chartConfig, score, { day = 0, now = Date.now() } = {}) {
    const name = task?.name || task?.title;
    const domain = task?.domain;
    const e = portfolioMakeEntry({
        taskId: String(task?.id ?? ''),
        taskName: name ? String(name) : null,
        domain: domain ? String(domain) : null,
        difficulty: Number(task?.difficulty),
        stars: Number(score?.stars),
        chartAppropriateness: Number(score?.chartAppropriateness),
        visualClarity: Number(score?.visualClarity),
        dataAccuracy: Number(score?.dataAccuracy),
        rawScore: Number(score?.rawScore),
        moneyEarned: Number(score?.moneyEarned),
        day: Number(day),
        submittedAt: Number(now)
    });
    // Key order is the saved order (exports are JSON text)
    return {
        schemaVersion: e.schemaVersion,
        taskId: e.taskId,
        taskName: e.taskName,
        domain: e.domain,
        difficulty: e.difficulty,
        chartConfig: pickChartConfig(chartConfig),
        stars: e.stars,
        scores: {
            chartAppropriateness: e.scores.chartAppropriateness,
            visualClarity: e.scores.visualClarity,
            dataAccuracy: e.scores.dataAccuracy,
            rawScore: e.scores.rawScore
        },
        moneyEarned: e.moneyEarned,
        day: e.day,
        submittedAt: e.submittedAt
    };
}

/**
 * Bring a saved entry up to the current schema. Entries written before
 * versioning (no schemaVersion) are treated as version 0. Anything that
 * isn't an object with a task id or name is dropped (returns null).
 * Entries from a newer build are kept untouched so a downgrade doesn't
 * destroy them.
 */
export function migratePortfolioEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const action = portfolioMigrationAction(
        typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0,
        Boolean(raw.taskId || raw.taskName)
    );
    if (action === 'newer') return { ...raw };
    if (action === 'drop') return null;
    // v0 -> v1: add the version, normalise scores/config, timestamp field name
    return makePortfolioEntry(
        { id: raw.taskId, name: raw.taskName, domain: raw.domain, difficulty: raw.difficulty },
        raw.chartConfig,
        { ...(raw.scores || {}), stars: raw.stars, moneyEarned: raw.moneyEarned },
        { day: raw.day, now: raw.submittedAt ?? raw.timestamp ?? 0 }
    );
}

/** Migrate and cap a saved list (newest last). */
export function normalizePortfolio(list) {
    if (!Array.isArray(list)) return [];
    const migrated = list.map(migratePortfolioEntry).filter(Boolean);
    return migrated.slice(portfolioKeepFrom(migrated.length));
}

/** Append an entry, keeping at most PORTFOLIO_MAX (oldest dropped). */
export function addPortfolioEntry(list, entry) {
    const next = Array.isArray(list) ? [...list, entry] : [entry];
    return next.slice(portfolioKeepFrom(next.length));
}

/** Filter by domain ('all' or empty = any) and minimum stars. */
export function filterPortfolio(list, { domain = 'all', minStars = 1 } = {}) {
    const items = Array.isArray(list) ? list : [];
    // A truthy non-string domain can match no stored (string) domain
    if (domain && domain !== 'all' && typeof domain !== 'string') return [];
    const keep = portfolioFilterIndexes({
        stars: items.map(e => Number(e.stars || 0)),
        domains: items.map(e => (typeof e.domain === 'string' ? e.domain : null)),
        domain: typeof domain === 'string' ? domain : null,
        minStars: Number(minStars)
    });
    return Array.from(keep, i => items[i]);
}

export function portfolioDomains(list) {
    const items = Array.isArray(list) ? list : [];
    return coreDomains({ stars: [], domains: items.map(e => (typeof e.domain === 'string' ? e.domain : null)) });
}

export function portfolioStats(list) {
    const items = Array.isArray(list) ? list : [];
    return coreStats({
        stars: items.map(e => Number(e.stars || 0)),
        domains: items.map(() => null)
    });
}

/** JSON export for backups or a personal website. */
export function exportPortfolioJSON(list, now = Date.now()) {
    return JSON.stringify({
        schemaVersion: PORTFOLIO_SCHEMA_VERSION,
        exportedAt: new Date(now).toISOString(),
        entries: normalizePortfolio(list)
    }, null, 2);
}

const escapeHTML = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Modal markup for the portfolio, newest first. Buttons call game.* handlers. */
export function renderPortfolioHTML(list, { domain = 'all', minStars = 1 } = {}) {
    const all = Array.isArray(list) ? list : [];
    const shown = filterPortfolio(all, { domain, minStars });
    const stats = portfolioStats(all);
    const options = ['all', ...portfolioDomains(all)]
        .map(d => `<option value="${escapeHTML(d)}"${d === domain ? ' selected' : ''}>${d === 'all' ? 'All domains' : escapeHTML(d)}</option>`)
        .join('');
    const rows = shown.map(e => ({ e, index: all.indexOf(e) })).reverse().map(({ e, index }) => `
        <li class="portfolio-entry">
            <strong>${escapeHTML(e.taskName)}</strong>
            <span class="portfolio-meta">${escapeHTML(e.domain)} · difficulty ${e.difficulty} · day ${e.day} · ${escapeHTML(e.chartConfig?.type || '?')} chart</span>
            <span class="portfolio-stars" aria-label="${e.stars} stars">${'★'.repeat(e.stars)}${'☆'.repeat(5 - e.stars)}</span>
            <button class="btn btn-secondary" data-portfolio-index="${index}" onclick="game.reopenPortfolioEntry(${index})">Reopen chart</button>
        </li>`).join('');
    return `
        <div class="portfolio-modal">
            <h2 id="modal-title">Career Portfolio</h2>
            <p>${stats.count} submissions · average ${stats.averageStars}★ · ${stats.fiveStar} five-star</p>
            <label>Domain
                <select id="portfolio-domain" onchange="game.showPortfolio(this.value)">${options}</select>
            </label>
            <ul class="portfolio-list">${rows || '<li>No submissions yet. Submit a chart to start your portfolio.</li>'}</ul>
            <button class="btn btn-secondary" onclick="game.exportPortfolio()">Export JSON</button>
            <button class="btn btn-primary" onclick="game.closeModal()">Close</button>
        </div>`;
}
