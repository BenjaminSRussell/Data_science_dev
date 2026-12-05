/**
 * LegalSystem.js
 * Manages the player's legal status and licenses. The rules (catalogs,
 * purchase checks, the weekly audit, issue severity) run in Rust
 * (crates/ds-core/src/legal_system.rs); this class keeps the game-state
 * plumbing, messages and save/load.
 */
import {
    legalLicenses, legalLawyerTiers, legalLawyerReduction, legalAcquireLicense,
    legalHireLawyer, legalProcessWeek, legalIssue
} from '../wasm/core.js';

/**
 * License catalog. getLicenseById() used to read gameState.licensePacks, which
 * nothing ever defines, so every City Hall purchase threw a TypeError.
 */
export const LICENSES = legalLicenses();

/** Lawyer retainers, cheapest first; the index is the tier's rank */
export const LAWYER_TIERS = legalLawyerTiers();

/** Rust takes the tier as a string; anything else matches no tier */
const tierId = t => (typeof t === 'string' ? t : undefined);

/** How much a retained lawyer cuts fines and sentences (0 without one) */
export function getLawyerReduction(tier) {
    return legalLawyerReduction(tierId(tier));
}

export class LegalSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.licenses = {};
        this.lawyer = null;
        // Recorded legal problems (data violations etc.) (#1173, #2074)
        this.legalIssues = [];
        this.legalTrouble = 0; // 0-100
    }

    /**
     * Acquire a license
     * @param {string} licenseId - The ID of the license to acquire
     * @returns {object} - Result object with success status and message
     */
    acquireLicense(licenseId) {
        const license = this.getLicenseById(licenseId);
        const r = legalAcquireLicense(
            license ? Number(license.cost) : undefined,
            Boolean(license && this.licenses[licenseId]),
            // ?. so a missing gameState fails at the write below, like the original
            Number(this.gameState?.money)
        );
        if (r.error === 'unknown') return { success: false, message: "Unknown license." };
        if (r.error === 'owned') return { success: false, message: "You already have this license." };
        if (r.error === 'funds') return { success: false, message: "Insufficient funds." };

        this.gameState.money = r.value;
        this.licenses[licenseId] = true;
        return { success: true, message: `Acquired ${license.name}!` };
    }

    /**
     * Check if a license is owned
     * @param {string} licenseId - The ID of the license to check
     * @returns {boolean} - True if the license is owned, false otherwise
     */
    hasLicense(licenseId) {
        return this.licenses[licenseId] === true;
    }

    /**
     * Get a license by its ID
     * @param {string} licenseId - The ID of the license to get
     * @returns {object|null} - The license object or null if not found
     */

    /**
     * Hire a lawyer retainer (cheap / average / expensive).
     * Invalid tiers must not touch money (#12).
     */
    hireLawyer(tier) {
        const r = legalHireLawyer(tierId(tier), tierId(this.lawyer), Number(this.gameState?.money));
        if (r.error === 'unknown') return { success: false, message: "Unknown lawyer tier." };
        // Re-buying the same (or a worse) retainer would just burn money
        if (r.error === 'retained') return { success: false, message: "You already retain an equal or better lawyer." };
        if (r.error === 'funds') return { success: false, message: "Cannot afford retainer." };
        const cost = r.value;
        this.gameState.money = Number(this.gameState.money) - cost;
        this.lawyer = tier;
        return { success: true, message: `Hired ${tier} lawyer for $${cost}.` };
    }

    /**
     * Weekly legal tick: accumulated legal trouble can trigger an audit fine
     * (a lawyer softens it); otherwise it slowly cools off (#1538)
     * @param {() => number} rng
     * @returns {{audited: boolean, fine: number, legalTrouble: number}}
     */
    processWeek(rng = Math.random) {
        const w = legalProcessWeek(Number(this.legalTrouble), Number(this.gameState?.money), tierId(this.lawyer), rng);
        if (w.money !== null) this.gameState.money = w.money;
        if (w.storedTrouble !== null) this.legalTrouble = w.storedTrouble;
        return { audited: w.audited, fine: w.fine, legalTrouble: w.legalTrouble };
    }

    getLicenseById(licenseId) {
        const packs = Array.isArray(this.gameState?.licensePacks) ? this.gameState.licensePacks : [];
        return LICENSES.find(l => l.id === licenseId) || packs.find(l => l.id === licenseId) || null;
    }

    /**
     * Record a legal issue (e.g. getting caught selling data). Raises legal
     * trouble and regulator heat (#1173, #2074).
     * @param {{type: string, severity?: number, description?: string}} issue
     */
    addLegalIssue(issue = {}) {
        const [severity, legalTrouble, heat] = legalIssue(Number(issue.severity), Number(this.legalTrouble || 0));
        const entry = {
            type: issue.type || 'unknown',
            severity,
            description: issue.description || '',
            day: this.gameState?.timeManager?.totalDays || 1
        };
        this.legalIssues.push(entry);
        if (this.legalIssues.length > 50) this.legalIssues.shift();
        this.legalTrouble = legalTrouble;
        this.gameState?.crimeSystem?.addHeat?.(heat);
        return entry;
    }

    toJSON() {
        return {
            licenses: this.licenses,
            lawyer: this.lawyer || null,
            legalIssues: this.legalIssues,
            legalTrouble: this.legalTrouble
        };
    }

    fromJSON(data) {
        if (!data) return;
        // Merge into the live map, and accept the older
        // { id: { acquired: true } } save shape (#1539)
        const saved = data.licenses && typeof data.licenses === 'object' ? data.licenses : {};
        for (const [id, value] of Object.entries(saved)) {
            const owned = value === true || (value && typeof value === 'object' && value.acquired === true);
            if (owned) this.licenses[id] = true;
            else delete this.licenses[id];
        }
        this.lawyer = data.lawyer || null;
        this.legalIssues = Array.isArray(data.legalIssues) ? data.legalIssues : [];
        this.legalTrouble = Number(data.legalTrouble) || 0;
    }
}