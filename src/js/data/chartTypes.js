/**
 * Chart Types - Available visualization types.
 * All of these are available from rank 0. Rank perks do not gate them (#2012).
 * The table lives in Rust (crates/ds-core/src/tables/chart_types.rs).
 */
import { tableChartTypes } from '../wasm/core.js';

export const CHART_TYPES = tableChartTypes();
