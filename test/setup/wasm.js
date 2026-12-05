// Instantiate the Rust/WASM core from disk before each test file: under
// vitest there is no server to fetch ds_core_bg.wasm from. (Paths, not URL
// objects: jsdom replaces the global URL, which node:fs rejects.)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initSync } from '../../src/wasm/pkg/ds_core.js';

const pkg = join(dirname(fileURLToPath(import.meta.url)), '../../src/wasm/pkg');
initSync({ module: readFileSync(join(pkg, 'ds_core_bg.wasm')) });
