# Data Science Tycoon

Web-based simulation game. Start as a Data Entry Clerk, complete data science tasks, and climb to Chief Data Officer.

## Core Gameplay

1. **Receive Task** - Boss assigns data visualization task with specific requirements
2. **Analyze Data** - Review dataset characteristics (type, size, patterns)
3. **Create Chart** - Select chart type, customize styling, configure options
4. **Submit & Score** - Boss rates work (1-5 stars) based on chart appropriateness and quality
5. **Earn & Progress** - Gain money and reputation, unlock ranks, access new locations

## Key Systems

### Task System
- **1000 data science tasks** across 9 domains (finance, healthcare, e-commerce, marketing, manufacturing, telecom, transportation, energy, education)
- Difficulty scales 1.0-9.8 with progression
- Tasks include specific numbers, tools, deliverables, and real-world context
- Each task specifies optimal/acceptable chart types

### Progression
- **7 Ranks**: Data Entry Clerk → Junior Analyst → Data Analyst → Senior Analyst → Lead Data Scientist → Principal Scientist → Chief Data Officer
- **Reputation system** unlocks promotions
- **Money system** for purchases (hardware, software, training)
- **Skill system** (Python, SQL, Statistics, ML, Communication, Charisma)

### World & Locations
- **19 locations** (from `LOCATIONS` in `src/js/game/WorldMap.js`): Studio Apartment, Your Office, Public Library, Fitness Center, Coffee Shop, Donut Delights, Bagel Bros, Flower Shop, The Data Lounge, First National Bank, Stock Exchange, City Hall, Tech University, Shopping Mall, Auto World, Downtown District, Innovation Hub, Platinum Heights, Property Investments
- Dynamic backgrounds with time-of-day and weather
- Map navigation system
- Location-specific activities and NPCs

### NPCs & Relationships
- Multiple NPCs with dialogue trees
- Relationship tracking with emotional states
- Romance system
- Storyline progression with branching narratives

### Time Management
- Day/night cycle (6 time slots per day)
- Activities consume time slots
- Weekly cycles with rent, events, news

### Additional Systems
- **Bank System**: Savings, loans, investments
- **Contract System**: Freelance projects with multi-stage completion
- **Stock Market**: Trading and portfolio management
- **Education System**: University courses and certifications
- **Crime System**: Optional illegal activities with consequences
- **AI Companion**: Automated work assistance
- **Hardware/Software**: Performance upgrades

## Tech Stack

- **Frontend**: Vanilla JavaScript (ES6 modules), CSS3
- **Build Tool**: Vite
- **Rust / WASM**: `crates/ds-core`, compiled with wasm-pack. Game logic is moving here from `src/js` (see `docs/RUST_CONVERSION.md`)
- **Rendering**: PixiJS for sprites, Chart.js for data visualizations
- **State Management**: Zustand
- **Testing**: Vitest
- **Storage**: LocalStorage

## Quick Start

Needs Node 20+, Rust (stable, with `rustup target add wasm32-unknown-unknown`) and
[wasm-pack](https://rustwasm.github.io/wasm-pack/). `dev`, `build` and `test` build
the Rust core to WASM first (`npm run build:rust`).

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5176`

### Production Build

```bash
npm run build
npm run preview
```

`dist/` is a static site. The cross-origin isolation headers
(`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`)
that `vite.config.js` sets for `npm run dev`/`preview` are only a Vite dev-server
setting, so production hosts need them configured separately:

- **Netlify / Cloudflare Pages:** `public/_headers` is copied into `dist/` and applies them.
- **Vercel, nginx, S3/CloudFront, etc.:** add the same two headers in that host's config.
- **GitHub Pages** can't set response headers. Nothing in the game needs cross-origin
  isolation today, so it still works there.

### Rust / WASM core

`crates/ds-core` holds game logic in Rust: the data-format helpers, the bank
rules and the old C++ core (`GameState`, `DataGenerator`, `Scorer`, `Economy`,
`TaskSystem`, same API the Emscripten build had). `src/js/wasm/core.js` loads
it once; JS modules call it. Parity tests in `test/parity` run the same inputs
through the original implementation and the Rust one. `test/e2e` drives the
built game in Chromium (`npm run build && npm run test:e2e`).

```bash
cargo test              # Rust unit tests + C++ parity
npm run build:rust      # WASM package into src/wasm/pkg
```

## Project Structure

```
src/
├── js/
│   ├── main.js              # Entry point, game initialization
│   ├── game/                # Core game systems
│   │   ├── GameState.js     # Central state management
│   │   ├── TaskSystem.js    # Task generation and management
│   │   ├── JobSystem.js     # Career progression
│   │   ├── TimeManager.js   # Day/night cycle
│   │   ├── NPCManager.js    # NPC system
│   │   ├── WorldMap.js      # Location system
│   │   └── [30+ systems]    # Specialized subsystems
│   ├── ui/                  # UI components and managers
│   ├── charts/              # Chart.js integration
│   ├── audio/               # Sound system
│   ├── save/                # Save/load system
│   ├── data/                # Game content (tasks, ranks, NPCs)
│   └── dev/                 # Developer tools and testing
├── styles/                  # CSS files (modular)
├── wasm/                    # wasm-pack output of crates/ds-core (generated)
└── assets/                  # Game assets

crates/ds-core/              # Rust game core (compiled to WASM)
scripts/                     # Build and utility scripts
test/                        # Unit, parity (test/parity) and browser (test/e2e) tests
```

## Development

- **Dev Mode**: Set `localStorage.setItem('dev_mode', 'true')` to enable dev menu
- **Testing**: `npm test` (Vitest)
- **Linting**: Custom static analysis in `scripts/static-bug-check.js`

## Key Files

- `src/js/main.js` - Game initialization and main loop
- `src/js/game/GameState.js` - Core state management
- `src/js/game/TaskSystem.js` - Task logic
- `src/js/data/comprehensive_datascience_tasks.js` - 1000 task database
- `index.html` - Main HTML structure

## Asset Management

- Large assets (sprites, backgrounds) are gitignored
- Compression scripts in `scripts/` for asset optimization
- `assets/` is served at `/assets` by the dev server and copied into `dist/assets` on build (see `vite.config.js`)
- Asset manifests: `game_asset_manifest.json` and `master_asset_manifest.json`

## Shared dataset catalog

[`datasets/manifest.json`](datasets/manifest.json) lists each sample dataset, the notebook that produced it, the local sample path, the Scrapy lake table, and the Data-visualizer API path. The three sample entries are documented in [`datasets/README.md`](datasets/README.md). In the game, NAVIGATION → DATA opens that list and exports the manifest. CI runs `node scripts/validate-dataset-manifest.js`.

## License

MIT
