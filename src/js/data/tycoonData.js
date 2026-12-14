/**
 * Office System - Upgradeable office spaces and staff
 * Core tycoon mechanics for building your data science empire
 */
import { tableOffices, tableStaffTypes } from '../wasm/core.js';

// Both tables live in Rust (crates/ds-core/src/tables/tycoon.rs) and are built here
// once, as plain arrays, at import.

// Office spaces you can unlock
export const OFFICES = tableOffices();

// Staff you can hire
// baseSalary is a daily rate. The live office screen does not hire from this table.
export const STAFF_TYPES = tableStaffTypes();
