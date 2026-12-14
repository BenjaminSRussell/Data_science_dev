/**
 * Strict structural comparison for the data tier (src/js/data → crates/ds-core/src/tables).
 *
 * A table built in Rust must be indistinguishable from the original JS literal:
 * - same prototype (plain object, array, or the same built-in);
 * - same own keys in the same order (Object.keys order is visible to every for...in and spread);
 * - leaves equal by Object.is (so -0, NaN and number-vs-string differences are caught);
 * - same frozen/sealed/extensible state;
 * - functions are compared by identity, since they stay in JS.
 *
 * Returns a list of differences, each a readable path, so a failing test names the exact field.
 */
export function tableDiffs(actual, expected, path = '$', out = []) {
    if (out.length >= 20) return out;
    if (Object.is(actual, expected)) return out;
    const ta = typeof actual;
    const te = typeof expected;
    if (ta !== te || actual === null || expected === null || te !== 'object') {
        out.push(`${path}: ${describe(actual)} !== ${describe(expected)}`);
        return out;
    }
    if (Object.getPrototypeOf(actual) !== Object.getPrototypeOf(expected)) {
        out.push(`${path}: prototype differs`);
        return out;
    }
    for (const check of ['isFrozen', 'isSealed', 'isExtensible']) {
        if (Object[check](actual) !== Object[check](expected)) {
            out.push(`${path}: Object.${check} ${Object[check](actual)} !== ${Object[check](expected)}`);
        }
    }
    const ka = Reflect.ownKeys(actual);
    const ke = Reflect.ownKeys(expected);
    if (ka.length !== ke.length || ka.some((k, i) => k !== ke[i])) {
        out.push(`${path}: keys [${ka.map(String).join(',')}] !== [${ke.map(String).join(',')}]`);
        return out;
    }
    for (const k of ke) {
        const da = Object.getOwnPropertyDescriptor(actual, k);
        const de = Object.getOwnPropertyDescriptor(expected, k);
        if (da.enumerable !== de.enumerable || da.writable !== de.writable || ('get' in da) !== ('get' in de)) {
            out.push(`${path}.${String(k)}: property attributes differ`);
            continue;
        }
        tableDiffs(actual[k], expected[k], `${path}.${String(k)}`, out);
    }
    return out;
}

/** Counts every leaf (non-object value) in a table, for the non-vacuity guard. */
export function countLeaves(value) {
    if (value === null || typeof value !== 'object') return 1;
    return Reflect.ownKeys(value).reduce((n, k) => n + countLeaves(value[k]), 0);
}

function describe(v) {
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'bigint') return `${v}n`;
    if (Object.is(v, -0)) return '-0';
    if (typeof v === 'function') return `function ${v.name}`;
    if (v && typeof v === 'object') return Array.isArray(v) ? `array(${v.length})` : 'object';
    return String(v);
}
