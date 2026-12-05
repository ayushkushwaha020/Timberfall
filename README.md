# Timberfall

A 3D Lumberjack, Domino Tree-Felling & River Log-Driving browser game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

## Features
- **Domino Tree-Felling:** Aim your swing (`Mouse` / `Swipe`) to topple towering pines into neighboring trees for multi-tree **Domino Chains** (`x2`–`x8`).
- **River Log-Driving & Log-Riding:** Roll logs into rushing river rapids, ride floating logs downstream, and dodge river boulders straight to the **Sawmill**.
- **5 Tools & Gear Upgrades:** Progress from the `Camp Hatchet` and `Double-Bit Felling Axe` to the `Gas Chainsaw`, `Twin-Bar Ripper`, and `Timber Titan Saw`.
- **Autonomous Beaver Crew:** Hire a beaver log-driving crew to haul logs from your sling to the Sawmill and earn Dam Bonuses.
- **15 Forest Ridges, 12 Skills & 8 Relics:** Unlock 4 skill branches (`Felling`, `River`, `Sawmill`, `Trail`) and uncover 8 lost camp relics.

## Controls
- **Move / Sprint:** `WASD` / `Arrow Keys` + `Shift` (Desktop) or **Left Virtual Stick** (Mobile)
- **Chop & Aim Domino:** Hold `Left Mouse` / `E` / `Double-Click` (Desktop) or **Tap / Hold Right Half** (Mobile)
- **Jump:** `Space` (Desktop) or **Jump** button (Mobile)
- **Deliver at Sawmill:** `F` (or tap prompt)
- **Timber Surge:** `Q` (when unlocked)
- **Switch POV:** `1` / `2` / `3` / `V`
- **Shop:** `B` | **Skills & Relics:** `J` | **Sound:** `M` | **Pause:** `Esc`

## Local Development
```bash
npm ci
npx tsc -b
npm test
npm run dev -- --port 5173
```
