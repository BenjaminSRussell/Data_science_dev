import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ChartManager } from '../../src/js/charts/ChartManager.js';

// Chart.js is a default export of 'chart.js/auto'; the mock records every
// constructed chart so tests can inspect the config it was given.
vi.mock('chart.js/auto', () => {
    const Chart = vi.fn(function (canvas, config) {
        this.canvas = canvas;
        this.config = config;
        this.data = config.data;
        this.options = config.options;
        this.destroy = vi.fn();
        this.update = vi.fn();
    });
    Chart.defaults = { font: {}, color: '', borderColor: '' };
    return { default: Chart };
});

const baseConfig = {
    type: 'line',
    palette: 'corporate',
    showLegend: true,
    showGrid: true,
    showDataLabels: false,
    title: ''
};

describe('ChartManager', () => {
    let chartManager;

    beforeEach(() => {
        chartManager = new ChartManager();
    });

    afterEach(() => {
        document.body.innerHTML = '';
        vi.clearAllMocks();
    });

    describe('buildChartConfig', () => {
        it('should build config from the first non-empty dataset', () => {
            const data = {
                labels: [1, 2, 3],
                datasets: { 'Dataset 2': [1, 2, 3] },
            };
            const config = chartManager.buildChartConfig(data, baseConfig);
            expect(config.type).toBe('line');
            expect(config.data.labels).toEqual([1, 2, 3]);
            expect(config.data.datasets).toHaveLength(1);
            expect(config.data.datasets[0].label).toBe('Dataset 2');
            expect(config.data.datasets[0].data).toEqual([1, 2, 3]);
            expect(config.data.datasets[0].borderWidth).toBe(3);
            expect(config.plugins).toEqual([ChartManager.dataLabelsPlugin]);
        });

        it('should fall back to data.rows if datasets are empty', () => {
            const data = {
                datasets: {},
                columns: ['Column 1', 'Column 2'],
                rows: [[1, 500], [2, 1500], [3, 2500]],
            };
            const config = chartManager.buildChartConfig(data, baseConfig);
            expect(config.data.labels).toEqual([1, 2, 3]);
            expect(config.data.datasets[0].label).toBe('Column 2');
            expect(config.data.datasets[0].data).toEqual([500, 1500, 2500]);
        });
    });

    describe('mapChartType', () => {
        it('should map "area" to "line"', () => {
            expect(chartManager.mapChartType('area')).toBe('line');
        });

        it('should default to "bar" for unrecognized types', () => {
            expect(chartManager.mapChartType('unknown')).toBe('bar');
        });
    });

    describe('buildChartOptions', () => {
        it('should return empty scales for pie/doughnut/polarArea', () => {
            const options = chartManager.buildChartOptions(baseConfig, 'pie', 'Value');
            expect(options.scales).toEqual({});
        });

        it('should populate scales for other types', () => {
            const options = chartManager.buildChartOptions(baseConfig, 'line', 'Value');
            expect(options.scales.y.ticks.callback(1500)).toBe('2k');
            expect(options.scales.y.ticks.callback(500)).toBe(500);
        });

        it('should prefix currency columns with a dollar sign on large ticks', () => {
            const options = chartManager.buildChartOptions(baseConfig, 'line', 'Revenue');
            expect(options.scales.y.ticks.callback(1500)).toBe('$2k');
        });
    });

    describe('copyToReviewChart', () => {
        beforeEach(() => {
            document.body.innerHTML = '<canvas id="preview-chart"></canvas><canvas id="submitted-chart"></canvas>';
        });

        it('should rebuild the review chart config with animation disabled', () => {
            chartManager.createPreviewChart({ labels: [1, 2, 3], datasets: { 'Dataset 2': [1, 2, 3] } }, baseConfig);
            chartManager.copyToReviewChart();
            expect(chartManager.reviewChart.config.data.datasets[0].data).toEqual([1, 2, 3]);
            expect(chartManager.reviewChart.config.options.animation).toBe(false);
        });

        it('should destroy pre-existing reviewChart', () => {
            chartManager.createPreviewChart({ labels: [1], datasets: { A: [1] } }, baseConfig);
            const oldReview = { destroy: vi.fn() };
            chartManager.reviewChart = oldReview;
            chartManager.copyToReviewChart();
            expect(oldReview.destroy).toHaveBeenCalled();
        });
    });

    describe('destroy', () => {
        it('should null both refs', () => {
            chartManager.previewChart = { destroy: vi.fn() };
            chartManager.reviewChart = { destroy: vi.fn() };
            chartManager.destroy();
            expect(chartManager.previewChart).toBeNull();
            expect(chartManager.reviewChart).toBeNull();
        });

        it('should be safe to call twice', () => {
            chartManager.destroy();
            chartManager.destroy();
            // No errors should be thrown
        });
    });
});
