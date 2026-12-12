/**
 * Frozen pre-port copy of SaveManager's migrateSaveRecord (playtest round 27 parity reference),
 * with the version comparison inline as it was before the port.
 */
import { SAVE_MIGRATIONS, SAVE_VERSION } from '../../../src/js/save/SaveManager.js';

export function referenceMigrateSaveRecord(record) {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
    let current = record;
    let version = Number.isInteger(current.version) ? current.version : 0;
    if (version > SAVE_VERSION) return null;
    while (version < SAVE_VERSION) {
        const step = SAVE_MIGRATIONS[version];
        if (!step) return null;
        current = step(current);
        version += 1;
        current.version = version;
    }
    return current;
}
