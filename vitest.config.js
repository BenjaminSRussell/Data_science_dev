import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    // Instantiates the Rust/WASM core (src/wasm/pkg) before each test file
    setupFiles: ['test/setup/wasm.js'],
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        localStorage: true
      }
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'test/',
        'dist/',
        '**/*.config.js',
        '**/*.d.ts'
        // src/js/main.js used to be excluded as "tested via integration
        // tests", but no automated integration suite exercises it (#627).
        // It is now unit-testable (MainGame.worldInputs.test.js imports it
        // with __DSD_NO_AUTOBOOT__), so it stays in the report and shows its
        // real coverage.
      ]
    },
    include: ['test/**/*.test.js', 'test/**/*.spec.js'],
    // test/e2e holds the Playwright browser smoke tests (npm run test:e2e)
    exclude: ['node_modules', 'dist', 'test/e2e/**']
  },
  resolve: {
    alias: {
      '@': '/src'
    }
  }
});

