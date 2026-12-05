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
- **Total Commits:** `5`
- **Recorded History:**
  1. `d9a3e50` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: initialize Timberfall 3D lumberjack & river log-driving game` (`31` files, `10,388` insertions)
  2. `d08def2` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `docs: record GitHub origin remote in agent.md`
  3. `c26eac1` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: upgrade 3-tier pines, moss/river shaders, splash/sawmill bursts, and lazy modals`
  4. `0ebbb4e` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: voxel overhaul, towering pines, skill-based domino 1/2/3, manual log toss, and fall stun hazard`
  5. `HEAD` (`feat: add grizzly hazard, river logjams, rare trees, sawmill yard upgrades, contracts, fever & target HUD`) | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | Added patrolling Grizzly Bear hazard with axe-repel counterplay, River Logjams on boulders, Golden/Amber Sap/Ancient Ironwood rare trees, live 3D Sawmill Yard Upgrades (`sorterChute`, `dryingKiln`, `millWagon`), timed Logging Contracts + `1x–3x` Fever Multiplier, camera shake, target lock ring, and live Target Tree HP bar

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
- `src/engine/TimberfallScene.ts` (`TimberfallScene`) — Three.js loop, 3-zone instanced towering 4-tier pine forest, `2.0s` falling trunks with ground danger warning strips & `1.5s` stun collision hazard, manual bank logs + `[G]` ballistic Toss into rushing river rapids, GLSL ground & river shaders, texel-snapped shadows, `webglcontextlost` recovery, and `localStorage` persistence (`timberfall_v1`).
- `src/engine/forestField.ts` (`ForestField`) — 15 concentric forest zones with 2D spatial bucket grid and skill-gated Domino Fall solver (`chopAt` felling `0 / 1 / 2 / 3` nearest surrounding trees).
- `src/engine/lumberProps.ts` (`LumberjackRig`, `buildForestEnvironment`) — Hytale/Minecraft voxel lumberjack (`1.85m`), 5 detailed axes/chainsaws, cobblestone-and-timber Sawmill Lodge with gable roof, chimney, porch lanterns & LED board, river boulders, distant pine ridges, and voxel clouds.
- `src/engine/proceduralTextures.ts` — Crisp `NearestFilter` pixel-art CanvasTexture generators (`flannel`, `pineBark`, `pineNeedle`, `sawmillPlank`, `cobble`, `forestGrass`, `riverWater`) plus `SawmillDisplayBoard`.
- `src/engine/wildlifeHazard.ts` (`GrizzlyHazard`) — Patrolling voxel Grizzly Bear with windup roar telegraph, charge attack, and axe-repel counterplay.
- `src/engine/BeaverCrew.ts` (`BeaverCrew`) — Autonomous beaver log-driver helper with persisted shuttle state.
- `src/audio/soundEngine.ts` (`soundEngine`) — Zero-dependency Web Audio synthesizer.
- `src/components/` — `ErrorBoundary.tsx`, `HUD.tsx`, `MobileControls.tsx`, `ShopModal.tsx`, `JournalModal.tsx`, `ToastFeed.tsx`.
- `src/engine/__tests__/forestField.test.ts` — Vitest unit test suite covering domino felling, zone clearing, relics, BeaverCrew, and progression math.
