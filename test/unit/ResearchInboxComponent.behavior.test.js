import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { html, render } from 'lit';
import { ResearchInboxComponent } from '../../src/js/ui/components/ResearchInboxComponent.js';

describe('ResearchInboxComponent Behavior', () => {
    let component;

    beforeAll(() => {
        component = new ResearchInboxComponent();
        document.body.appendChild(component);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    afterAll(() => {
        document.body.removeChild(component);
    });

    it('should open the inbox and set state correctly', () => {
        const papers = [{ id: 1, read: false, isBreakthrough: false, paper: { title: 'Paper 1', description: '', keywords: [] } }];
        const unreadCount = 1;

        component.open(papers, unreadCount);

        expect(component.isOpen).toBe(true);
        expect(component.papers).toBe(papers);
        expect(component.unreadCount).toBe(unreadCount);
        expect(component.activeTab).toBe('all');
    });

    it('should close the inbox without altering papers or unreadCount', () => {
        const papers = [{ id: 1, read: false, isBreakthrough: false, paper: { title: 'Paper 1', description: '', keywords: [] } }];
        const unreadCount = 1;

        component.open(papers, unreadCount);
        component.close();

        expect(component.isOpen).toBe(false);
        expect(component.papers).toBe(papers);
        expect(component.unreadCount).toBe(unreadCount);
    });

    it('should update papers and unreadCount correctly', () => {
        const papers = [{ id: 1, read: false, isBreakthrough: false, paper: { title: 'Paper 1', description: '', keywords: [] } }];
        const unreadCount = 1;

        component.updatePapers(papers, unreadCount);

        expect(component.papers).toBe(papers);
        expect(component.unreadCount).toBe(unreadCount);
    });

    it('should update papers and unreadCount to default values when undefined', () => {
        component.updatePapers();

        expect(component.papers).toEqual([]);
        expect(component.unreadCount).toBe(0);
    });

    it('should dispatch paper-click carrying the same notification object on paper card click', async () => {
        const papers = [{ id: 1, read: false, isBreakthrough: false, paper: { title: 'Paper 1', description: '', keywords: [] } }];
        component.open(papers);
        await component.updateComplete;
        const dispatchSpy = vi.spyOn(component, 'dispatchEvent');

        const paperCard = component.shadowRoot.querySelector('.paper-card');
        paperCard.dispatchEvent(new MouseEvent('click'));

        expect(dispatchSpy).toHaveBeenCalledTimes(1);
        const event = dispatchSpy.mock.calls[0][0];
        expect(event.type).toBe('paper-click');
        expect(event.detail.notification).toBe(papers[0]);
    });

    it('should dispatch inbox-close with empty detail on close button click', () => {
        component.open([{ id: 1, read: false, isBreakthrough: false, paper: { title: 'Paper 1', description: '', keywords: [] } }]);
        const dispatchSpy = vi.spyOn(component, 'dispatchEvent');

        const closeButton = component.shadowRoot.querySelector('.inbox-close-btn');
        closeButton.dispatchEvent(new MouseEvent('click'));

        expect(dispatchSpy).toHaveBeenCalledTimes(1);
        const event = dispatchSpy.mock.calls[0][0];
        expect(event.type).toBe('inbox-close');
        expect(event.detail).toEqual({});
    });
});