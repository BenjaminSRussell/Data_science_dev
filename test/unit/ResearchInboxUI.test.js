import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ResearchInboxUI } from '../../src/js/ui/ResearchInboxUI';

// Inbox items carry the paper details under `paper` and a `read` flag
const makeItem = (id, { isBreakthrough = false, read = false } = {}) => ({
    id,
    read,
    isBreakthrough,
    paper: {
        title: `Paper ${id}`,
        authors: 'A. Author',
        year: 2024,
        venue: 'Venue',
        description: 'Description',
        keywords: []
    }
});

const renderedIds = (ui) => Array.from(ui.container.querySelectorAll('.paper-card'))
    .map(card => card.dataset.notificationId);

describe('ResearchInboxUI', () => {
    let researchPaperSystem;
    let researchInboxUI;

    beforeEach(() => {
        document.body.innerHTML = '';
        researchPaperSystem = {
            getInbox: vi.fn(() => []),
            getUnreadCount: vi.fn(() => 0),
            markAsRead: vi.fn()
        };

        researchInboxUI = new ResearchInboxUI(researchPaperSystem);
        // Falls back to the DOM view because the Lit component is not registered in tests
        researchInboxUI.createInboxUI();
    });

    describe('renderPapers(filter)', () => {
        it('should render only unread papers when filter is "unread"', () => {
            researchPaperSystem.getInbox.mockReturnValue([
                makeItem(1),
                makeItem(2, { read: true })
            ]);

            researchInboxUI.renderPapers('unread');

            expect(renderedIds(researchInboxUI)).toEqual(['1']);
        });

        it('should render only breakthrough papers when filter is "breakthrough"', () => {
            researchPaperSystem.getInbox.mockReturnValue([
                makeItem(1, { isBreakthrough: true }),
                makeItem(2, { read: true })
            ]);

            researchInboxUI.renderPapers('breakthrough');

            expect(renderedIds(researchInboxUI)).toEqual(['1']);
        });

        it('should render all papers when filter is "all" or unrecognized', () => {
            researchPaperSystem.getInbox.mockReturnValue([
                makeItem(1, { isBreakthrough: true }),
                makeItem(2, { read: true })
            ]);

            researchInboxUI.renderPapers('all');
            expect(renderedIds(researchInboxUI)).toEqual(['1', '2']);

            researchInboxUI.renderPapers('unknown');
            expect(renderedIds(researchInboxUI)).toEqual(['1', '2']);
        });

        it('should render "No papers found" empty state when no papers match filter', () => {
            researchPaperSystem.getInbox.mockReturnValue([makeItem(1, { read: true })]);

            researchInboxUI.renderPapers('unread');

            expect(renderedIds(researchInboxUI)).toEqual([]);
            expect(researchInboxUI.container.innerHTML).toContain('No papers found');
        });
    });

    describe('open()/close()/toggle()', () => {
        it('should open the inbox and render all papers', () => {
            researchPaperSystem.getInbox.mockReturnValue([makeItem(1, { isBreakthrough: true })]);

            researchInboxUI.open();

            expect(researchInboxUI.isOpen).toBe(true);
            expect(researchInboxUI.container.style.display).toBe('flex');
            expect(renderedIds(researchInboxUI)).toEqual(['1']);
        });

        it('should toggle the inbox state', () => {
            researchInboxUI.isOpen = true;

            researchInboxUI.toggle();

            expect(researchInboxUI.isOpen).toBe(false);

            researchInboxUI.toggle();

            expect(researchInboxUI.isOpen).toBe(true);
        });

        it('should update the unread count on a second call', () => {
            researchPaperSystem.getUnreadCount.mockReturnValue(1);
            researchInboxUI.updateUnreadCount();
            const unreadTab = researchInboxUI.container.querySelector('.inbox-tab[data-tab="unread"]');
            expect(unreadTab.textContent).toBe('Unread (1)');

            researchPaperSystem.getUnreadCount.mockReturnValue(2);
            researchInboxUI.updateUnreadCount();
            expect(unreadTab.textContent).toBe('Unread (2)');
        });
    });
});
