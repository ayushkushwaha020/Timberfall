# Timberfall

A 3D Lumberjack, Domino Tree-Felling & River Log-Driving browser game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

## Features
- **Upgradeable Domino Fall (`1/2/3`):** Single-tree chopping by default; unlock **Domino Fall** in the Skills Journal to fell `+1` nearest neighbor (2 total), then `+2` (3 total), up to `+3` surrounding towering pines (4 total).
- **2.0s Falling Hazard:** Felled pines take 2 full seconds to crash down over amber-to-crimson ground warning strips—step clear or get stunned for `1.5s` and drop a carried log!
- **Manual Hauling & River Log-Driving:** Pick up felled logs along the forest floor, carry them to the **Sawmill Lodge** (`F`), or press `G` (or tap **Toss**) to chuck carried logs into the rushing river rapids downstream.
- **Rare Trees, Hazards & Fever Combos:** Hunt **Golden Pines**, **Amber Sap Pines**, and **Ancient Ironwoods** while dodging falling trunks, clearing **River Logjams**, and fending off the patrolling **Grizzly Bear** to keep your **Fever Multiplier (`x1`–`x3`)** alive.
- **Sawmill Yard Upgrades & Contracts:** Upgrade the **Log Sorter Chute**, **Brick Drying Kiln**, and **Timber Wagon**, and complete timed **Logging Contracts** for cash rushes.
- **4 Switchable Lumberjack Characters (`C` or Shop):** Swap live between **Redwood Paul**, **Cedar Warden**, **Nightshift Jack**, and **Yukon Ridge** with distinct crisp buffalo-plaid shirts, custom overalls/packs, and unique hats (`hardhat`, `forester`, `beanie`, `cowboy`).
- **5 Tools & Gear Upgrades:** Progress from the `Camp Hatchet` and `Double-Bit Felling Axe` to the `Gas Chainsaw`, `Twin-Bar Ripper`, and `Timber Titan Saw`.
- **Autonomous Beaver Crew & 15 Ridges:** Hire a beaver log-driving crew to shuttle logs and earn Dam Bonuses across 15 forest ridges, 12 skills, and 8 hidden relics.

## Controls
- **Move / Sprint:** `WASD` / `Arrow Keys` + `Shift` (Desktop) or **Left Virtual Stick** (Mobile)
- **Chop & Aim:** Hold `Left Mouse` / `E` / `Double-Click` (Desktop) or **Tap / Hold Right Half** (Mobile)
- **Toss Logs into River:** `G` (Desktop) or **Toss** button (Mobile)
- **Jump:** `Space` (Desktop) or **Jump** button (Mobile)
- **Deliver at Sawmill:** `F` (or tap prompt)
- **Timber Surge:** `Q` (when unlocked)
- **Switch POV:** `1` / `2` / `3` / `V` | **Switch Character:** `C`
- **Shop:** `B` | **Skills & Relics:** `J` | **Sound:** `M` | **Pause:** `Esc`

## Local Development
```bash
npm ci
npx tsc -b
npm test
npm run dev -- --port 5173
```
