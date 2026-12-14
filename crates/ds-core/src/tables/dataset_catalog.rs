//! `src/js/data/DatasetCatalog.js` has no plain static table, so nothing is ported here.
//! `DATASET_MANIFEST` is the imported `datasets/manifest.json` (the source of truth that
//! CI validates), and the rest of the module is functions (listing, HTML render, download).
//! The only literal, the HTML escape map, is built inside `escapeHTML`'s callback.
