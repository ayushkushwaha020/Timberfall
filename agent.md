# Repository Agent Ledger — Timberfall

> Single-file orientation ledger for any AI agent or developer working on this repository.

## 1. Repository & Contact Metadata
- **Project Name:** Timberfall — 3D Lumberjack & River Log-Driving Game
- **GitHub Repository:** `https://github.com/ayushkushwaha020/Timberfall`
- **Remote (`origin`):** `https://github.com/ayushkushwaha020/Timberfall.git`
- **Active Branch:** `main`
- **Owner / Maintainer Contact:** `Ayush Kushwaha <ayushkush880@gmail.com>`
- **Local Workspace Path:** `F:\anti gravity\timberfall`
- **Initial Creation Date:** `2026-12-05`

---

## 2. Commit History & Count
- **Total Commits:** `1`
- **Recorded History:**
  1. `HEAD` (`feat: initialize Timberfall 3D lumberjack & river log-driving game`) | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | Initialized full 3D lumberjack, domino tree-felling, river log-driving, beaver crew, skill tree, Web Audio, responsive HUD/mobile controls, Vitest suite, and Render config

---

## 3. Commands Used
```bash
npm install
npx tsc -b
npx vitest run
npm run dev -- --port 5173
npm run build
```

---

## 4. Render Deployment Configuration
- **Blueprint:** `render.yaml` (`static` site, `npm ci && npm run build`, publish `dist`, SPA fallback + CSP/HSTS/Permissions-Policy/Cache-Control headers)

---

## 5. Architecture & File Map
- `src/engine/TimberfallScene.ts` (`TimberfallScene`) — Three.js loop, 3-zone instanced pine forest, falling trunk animations, river log-driving & rock collisions, rushing river GLSL shader, texel-snapped shadows, `webglcontextlost` recovery, and `localStorage` persistence (`timberfall_v1`).
- `src/engine/forestField.ts` (`ForestField`) — 15 concentric forest zones with 2D spatial bucket grid and domino chain-fall solver (`chopAt`).
- `src/engine/lumberProps.ts` (`LumberjackRig`, `buildForestEnvironment`) — Stylized lumberjack character, 5 axes/chainsaws, Sawmill complex with LED board, river boulders, distant pine ridges, and blocky clouds.
- `src/engine/BeaverCrew.ts` (`BeaverCrew`) — Autonomous beaver log-driver helper with persisted shuttle state.
- `src/audio/soundEngine.ts` (`soundEngine`) — Zero-dependency Web Audio synthesizer.
- `src/components/` — `ErrorBoundary.tsx`, `HUD.tsx`, `MobileControls.tsx`, `ShopModal.tsx`, `JournalModal.tsx`, `ToastFeed.tsx`.
- `src/engine/__tests__/forestField.test.ts` — Vitest unit test suite covering domino felling, zone clearing, relics, BeaverCrew, and progression math.
