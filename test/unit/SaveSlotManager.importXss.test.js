/**
 * Regression: an imported (shared) save file must not inject markup into the
 * save-slot list. Every save-derived field is rendered as literal text.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SaveManager, SAVE_VERSION } from '../../src/js/save/SaveManager.js';
import { SaveSlotManager } from '../../src/js/ui/SaveSlotManager.js';

const PAYLOAD = '<img src=x onerror="window.__xss=1">';

describe('SaveSlotManager import XSS', () => {
    let sm;
    let ssm;

    beforeEach(() => {
        localStorage.clear();
        delete window.__xss;
        document.body.innerHTML = '<div class="menu-navigation"><button id="btn-new-game"></button></div>';
        sm = new SaveManager();
        ssm = new SaveSlotManager(sm, vi.fn(), { showToast: vi.fn(), showError: vi.fn() });
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders hostile fields from an imported save as text, creating no elements', () => {
        const record = {
            version: SAVE_VERSION,
            timestamp: Date.now(),
            metadata: { name: PAYLOAD },
            state: {
                rankIndex: 0,
                money: PAYLOAD,
                reputation: PAYLOAD,
                timeManager: { totalDays: PAYLOAD }
            }
        };
        ssm.init();
        const slot = ssm.importFromText(JSON.stringify(record));
        expect(slot).toBe(0);

        const dropdown = document.getElementById('save-slots-dropdown');
        expect(dropdown).not.toBeNull();
        expect(dropdown.querySelector('img')).toBeNull();
        expect(document.querySelector('img')).toBeNull();
        expect(window.__xss).toBeUndefined();

        const card = dropdown.querySelector('.save-slot-item.filled');
        expect(card.querySelector('.slot-item-title').textContent).toBe(PAYLOAD);
        const stats = card.querySelector('.slot-item-stats').textContent;
        expect(stats).toContain(`$${PAYLOAD}`);
        expect(stats).toContain(`${PAYLOAD} Rep`);
        expect(stats).toContain(`Day ${PAYLOAD}`);
    });

    it('keeps the normal numeric rendering unchanged', () => {
        const record = {
            version: SAVE_VERSION,
            timestamp: Date.now(),
            metadata: { name: 'My Run' },
            state: { rankIndex: 0, money: 12345, reputation: 7, timeManager: { totalDays: 3 } }
        };
        ssm.init();
        expect(ssm.importFromText(JSON.stringify(record))).toBe(0);
        const card = document.querySelector('.save-slot-item.filled');
        const spans = [...card.querySelectorAll('.slot-item-stats span')].map(s => s.textContent);
        expect(spans).toEqual([`$${(12345).toLocaleString()}`, '•', '7 Rep', '•', 'Day 3']);
        expect(card.querySelector('.slot-item-title').textContent).toBe('My Run');
    });
});
