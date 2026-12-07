import {
  CharacterDef,
  CharacterId,
  CrewUpgradeDef,
  CrewUpgradeId,
  RelicDef,
  SawmillUpgradeDef,
  SawmillUpgradeId,
  SkillBranch,
  SkillDef,
  ToolDef,
  ToolId,
  TreeKind,
  UpgradeDef,
  UpgradeId,
} from '../types/game';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'classic_logger',
    name: 'Redwood Paul',
    tagline: 'Crimson buffalo-plaid flannel, indigo overalls & bright headlamp hardhat.',
    flannelBase: '#991b1b',
    flannelDark: '#450a0a',
    flannelAccent: '#dc2626',
    denimColor: 0x25476e,
    hatColor: 0xfacc15,
    hatTrimColor: 0xca8a04,
    beardColor: 0x4a2915,
    skinColor: 0xf2c2a2,
    packColor: 0x3f6212,
    swatchHex: '#dc2626',
    hatStyle: 'hardhat',
  },
  {
    id: 'emerald_warden',
    name: 'Cedar Warden',
    tagline: 'Forest-emerald plaid wool, moss canvas overalls & wide forester hat.',
    flannelBase: '#166534',
    flannelDark: '#052e16',
    flannelAccent: '#22c55e',
    denimColor: 0x3f4e34,
    hatColor: 0x78350f,
    hatTrimColor: 0xd97706,
    beardColor: 0x7c2d12,
    skinColor: 0xe6ad8a,
    packColor: 0x713f12,
    swatchHex: '#16a34a',
    hatStyle: 'forester',
  },
  {
    id: 'midnight_sawyer',
    name: 'Nightshift Jack',
    tagline: 'Blaze-orange & slate plaid shirt, dark iron overalls & LED logger beanie.',
    flannelBase: '#c2410c',
    flannelDark: '#1e293b',
    flannelAccent: '#fb923c',
    denimColor: 0x1e293b,
    hatColor: 0x334155,
    hatTrimColor: 0xf97316,
    beardColor: 0x18181b,
    skinColor: 0xd49674,
    packColor: 0x292524,
    swatchHex: '#f97316',
    hatStyle: 'beanie',
  },
  {
    id: 'gold_prospector',
    name: 'Yukon Ridge',
    tagline: 'Amber-ochre flannel coat, sepia denim & rugged frontier cowboy brim.',
    flannelBase: '#a16207',
    flannelDark: '#422006',
    flannelAccent: '#facc15',
    denimColor: 0x451a03,
    hatColor: 0x92400e,
    hatTrimColor: 0xfbbf24,
    beardColor: 0x94a3b8,
    skinColor: 0xf1c2a0,
    packColor: 0x4c1d95,
    swatchHex: '#eab308',
    hatStyle: 'cowboy',
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterDef> = CHARACTERS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CharacterId, CharacterDef>,
);

export const SAVE_KEY = 'timberfall_v1';
export const TOTAL_ZONES = 15;
export const BASE_ZONE_UNLOCK_COST = 180;
export const BEAVER_CREW_COST = 150;

export function getZoneUnlockCost(currentZone: number): number {
  const z = Math.max(1, Math.min(TOTAL_ZONES, Math.floor(currentZone)));
  return Math.round((BASE_ZONE_UNLOCK_COST * Math.pow(1.42, z - 1)) / 25) * 25;
}

export const TOOLS: ToolDef[] = [
  {
    id: 'hatchet',
    name: 'Camp Hatchet',
    cost: 0,
    chopPower: 1.65,
    chopRadius: 2.1,
    moveSpeed: 7.4,
    isMotorized: false,
    tagline: 'Hand-forged hickory hatchet. Tougher pines take steady swings to notch.',
    color: '#d97706',
  },
  {
    id: 'felling_axe',
    name: 'Double-Bit Felling Axe',
    cost: 48,
    chopPower: 3.4,
    chopRadius: 2.6,
    moveSpeed: 8.2,
    isMotorized: false,
    tagline: 'Heavy twin-blade logger axe that drops towering pines twice as fast.',
    color: '#38bdf8',
  },
  {
    id: 'chainsaw',
    name: 'Gas Chainsaw',
    cost: 240,
    chopPower: 7.5,
    chopRadius: 3.2,
    moveSpeed: 9.0,
    isMotorized: true,
    tagline: 'High-RPM two-stroke bar saw for rapid directional felling.',
    color: '#f97316',
  },
  {
    id: 'twin_saw',
    name: 'Twin-Bar Ripper',
    cost: 1100,
    chopPower: 16.5,
    chopRadius: 4.0,
    moveSpeed: 10.0,
    isMotorized: true,
    tagline: 'Dual carbide chains slice old-growth pines into river timber.',
    color: '#a855f7',
  },
  {
    id: 'harvester_rig',
    name: 'Timber Titan Saw',
    cost: 5200,
    chopPower: 38.0,
    chopRadius: 5.0,
    moveSpeed: 11.2,
    isMotorized: true,
    tagline: 'Industrial hydraulic felling head built for massive mountain ridges.',
    color: '#34d399',
  },
];

export const TOOL_MAP: Record<ToolId, ToolDef> = TOOLS.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<ToolId, ToolDef>,
);

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'edge',
    name: 'Tungsten Saw Teeth',
    description: '+25% tree-chopping power per level.',
    baseCost: 18,
    costScale: 1.68,
    maxLevel: 12,
    unitLabel: (lvl) => `+${lvl * 25}% chop`,
  },
  {
    id: 'reach',
    name: 'Long-Handle Reach',
    description: '+12% swing & domino push radius per level.',
    baseCost: 24,
    costScale: 1.74,
    maxLevel: 8,
    unitLabel: (lvl) => `+${lvl * 12}% reach`,
  },
  {
    id: 'carry',
    name: 'Timber Sling Rig',
    description: 'Carry more logs manually before rolling them into the river or sawmill.',
    baseCost: 16,
    costScale: 1.66,
    maxLevel: 10,
    unitLabel: (lvl) => `${3 + lvl * 2} logs`,
  },
  {
    id: 'bounty',
    name: 'Millwork Contract',
    description: 'Increases sawmill payout by +$4.50 per log.',
    baseCost: 20,
    costScale: 1.7,
    maxLevel: 12,
    unitLabel: (lvl) => `$${(12 + lvl * 4.5).toFixed(2)}/log`,
  },
  {
    id: 'boots',
    name: 'Caulked Logger Boots',
    description: '+10% running & log-riding speed per level.',
    baseCost: 25,
    costScale: 1.68,
    maxLevel: 8,
    unitLabel: (lvl) => `+${lvl * 10}% speed`,
  },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<UpgradeId, UpgradeDef>,
);

export const CREW_UPGRADES: CrewUpgradeDef[] = [
  {
    id: 'crewSpeed',
    name: 'Swift-Tail Paddlers',
    description: '+25% beaver crew river & bank swim speed per level.',
    baseCost: 80,
    costScale: 1.85,
    maxLevel: 6,
    unitLabel: (lvl) => `+${lvl * 25}% speed`,
  },
  {
    id: 'crewStrength',
    name: 'Iron-Tooth Hauling',
    description: 'Beaver crew drags +1 extra felled log per trip.',
    baseCost: 110,
    costScale: 1.95,
    maxLevel: 6,
    unitLabel: (lvl) => `${1 + lvl} logs/trip`,
  },
  {
    id: 'crewBonus',
    name: 'Dam-Master Bonus',
    description: '+$18 extra timber bonus every 2 beaver deliveries.',
    baseCost: 130,
    costScale: 2.0,
    maxLevel: 6,
    unitLabel: (lvl) => `+$${25 + lvl * 18} cycle`,
  },
];

export const CREW_UPGRADE_MAP: Record<CrewUpgradeId, CrewUpgradeDef> = CREW_UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<CrewUpgradeId, CrewUpgradeDef>,
);

export const SAWMILL_UPGRADES: SawmillUpgradeDef[] = [
  {
    id: 'sorterChute',
    name: 'Log Sorter Chute',
    description: 'Adds twin high-speed river blades and boosts delivered log payouts +20% per rank.',
    baseCost: 95,
    costScale: 1.9,
    maxLevel: 4,
    unitLabel: (lvl) => `+${lvl * 20}% log value`,
  },
  {
    id: 'dryingKiln',
    name: 'Brick Drying Kiln',
    description: 'Constructs a brick kiln beside the lodge that seasons timber for +$14/rank per mill haul.',
    baseCost: 135,
    costScale: 1.95,
    maxLevel: 4,
    unitLabel: (lvl) => `+$${lvl * 14} kiln bonus`,
  },
  {
    id: 'millWagon',
    name: 'Sawmill Timber Wagon',
    description: 'Deploys a heavy freight wagon at the bridge, increasing contract & yard payouts +18%/rank.',
    baseCost: 210,
    costScale: 2.05,
    maxLevel: 3,
    unitLabel: (lvl) => `+${lvl * 18}% yard`,
  },
];

export const SAWMILL_UPGRADE_MAP: Record<SawmillUpgradeId, SawmillUpgradeDef> =
  SAWMILL_UPGRADES.reduce(
    (acc, u) => {
      acc[u.id] = u;
      return acc;
    },
    {} as Record<SawmillUpgradeId, SawmillUpgradeDef>,
  );

export const TREE_KIND_META: Record<
  TreeKind,
  { name: string; colorHex: number; hpMult: number; valueMult: number; logsBonus: number }
> = {
  0: { name: 'Timber Pine', colorHex: 0xecfdf5, hpMult: 1.0, valueMult: 1.0, logsBonus: 0 },
  1: { name: 'Oak Tree', colorHex: 0x86efac, hpMult: 1.15, valueMult: 1.85, logsBonus: 1 },
  2: { name: 'Redwood Cedar', colorHex: 0xfdba74, hpMult: 1.3, valueMult: 2.75, logsBonus: 1 },
  3: { name: 'Redwood Cedar', colorHex: 0xfdba74, hpMult: 1.3, valueMult: 2.75, logsBonus: 1 },
};

export const BRANCH_META: Record<SkillBranch, { label: string; accent: string; border: string; bg: string }> = {
  felling: {
    label: 'Felling & Domino',
    accent: 'text-amber-300',
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/10',
  },
  river: {
    label: 'River Log-Drive',
    accent: 'text-cyan-300',
    border: 'border-cyan-500/30',
    bg: 'bg-cyan-500/10',
  },
  sawmill: {
    label: 'Sawmill Bounty',
    accent: 'text-emerald-300',
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/10',
  },
  trail: {
    label: 'Trail & Relics',
    accent: 'text-violet-300',
    border: 'border-violet-500/30',
    bg: 'bg-violet-500/10',
  },
};

export const SKILLS: SkillDef[] = [
  {
    id: 'fell_torque',
    branch: 'felling',
    tier: 1,
    name: 'Deep Notch',
    description: '+18% chopping power per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'fell_domino',
    branch: 'felling',
    tier: 2,
    name: 'Domino Fall',
    description: 'Felling a tree also knocks down 1 / 2 / 3 nearest surrounding trees (2 / 3 / 4 total).',
    maxRank: 3,
    costPerRank: 1,
    requires: 'fell_torque',
  },
  {
    id: 'fell_surge',
    branch: 'felling',
    tier: 3,
    name: 'Timber Surge [Q]',
    description: 'Capstone: Unlocks [Q] Timber Surge (2.6x chop speed & +40% reach for 12s).',
    maxRank: 1,
    costPerRank: 2,
    requires: 'fell_domino',
  },
  {
    id: 'riv_current',
    branch: 'river',
    tier: 1,
    name: 'Swift Rapids',
    description: '+20% faster river log flow toward the sawmill per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'riv_skim',
    branch: 'river',
    tier: 2,
    name: 'Rock Dodger',
    description: 'Logs automatically steer around river boulders more reliably.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'riv_current',
  },
  {
    id: 'riv_autopush',
    branch: 'river',
    tier: 3,
    name: 'Gravity Chute',
    description: 'Capstone: Felled logs launch directly toward the river current automatically.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'riv_skim',
  },
  {
    id: 'mill_grade',
    branch: 'sawmill',
    tier: 1,
    name: 'Heartwood Grading',
    description: '+15% cash value per milled log per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'mill_relic',
    branch: 'sawmill',
    tier: 2,
    name: 'Forest Antiquarian',
    description: '+35% cash payout from lost camp relics per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'mill_grade',
  },
  {
    id: 'mill_coop',
    branch: 'sawmill',
    tier: 3,
    name: 'Timber Co-Op',
    description: 'Capstone: Passive $/sec scaling with overall forest recovery %.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'mill_relic',
  },
  {
    id: 'trail_sonar',
    branch: 'trail',
    tier: 1,
    name: 'Scout Sense',
    description: 'Shows distance ping when near a hidden camp relic.',
    maxRank: 2,
    costPerRank: 1,
  },
  {
    id: 'trail_beacon',
    branch: 'trail',
    tier: 2,
    name: 'Surveyor Flare',
    description: 'Projects a vertical amber beam over uncollected relics.',
    maxRank: 1,
    costPerRank: 1,
    requires: 'trail_sonar',
  },
  {
    id: 'trail_xp',
    branch: 'trail',
    tier: 3,
    name: 'Master Woodsman',
    description: 'Capstone: +30% XP gained from all felled logs & mill deliveries.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'trail_beacon',
  },
];

export const SKILL_MAP: Record<string, SkillDef> = SKILLS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<string, SkillDef>,
);

export const RELICS: RelicDef[] = [
  {
    id: 'brass_compass',
    name: 'Surveyor Brass Compass',
    lore: 'Dropped by the 1924 timber crew scouting the upper rapids.',
    rewardCash: 45,
    rewardXp: 35,
    color: '#fbbf24',
    shape: 'compass',
  },
  {
    id: 'iron_wedge',
    name: 'Forged Felling Wedge',
    lore: 'Stamped with an old pine-tree foundry mark.',
    rewardCash: 80,
    rewardXp: 55,
    color: '#38bdf8',
    shape: 'axehead',
  },
  {
    id: 'storm_lantern',
    name: 'River-Driver Lantern',
    lore: 'Still smells faintly of kerosene and cedar smoke.',
    rewardCash: 140,
    rewardXp: 85,
    color: '#f97316',
    shape: 'lantern',
  },
  {
    id: 'amber_sap',
    name: 'Crystallized Pine Amber',
    lore: 'Golden resin preserved at the roots of an ancient spruce.',
    rewardCash: 240,
    rewardXp: 130,
    color: '#facc15',
    shape: 'gem',
  },
  {
    id: 'silver_peavey',
    name: 'Silver Peavey Hook',
    lore: 'Ceremonial river-driver pole awarded to rapid-runners.',
    rewardCash: 400,
    rewardXp: 190,
    color: '#cbd5e1',
    shape: 'axehead',
  },
  {
    id: 'jade_totem',
    name: 'Carved Cedar Gem',
    lore: 'A deep-woods charm from the misty northern ridge.',
    rewardCash: 650,
    rewardXp: 280,
    color: '#34d399',
    shape: 'gem',
  },
  {
    id: 'mill_chronometer',
    name: 'Sawmill Master Chronometer',
    lore: 'Kept shift whistles on time across the entire valley.',
    rewardCash: 1050,
    rewardXp: 420,
    color: '#c084fc',
    shape: 'compass',
  },
  {
    id: 'golden_broadaxe',
    name: 'Gilded Timber Crown',
    lore: 'Legend says whoever clears all 15 ridges earns the valley key.',
    rewardCash: 1800,
    rewardXp: 700,
    color: '#fde047',
    shape: 'lantern',
  },
];

export function xpNeededForLevel(level: number): number {
  const safe = Number.isFinite(level) && level >= 1 ? Math.floor(level) : 1;
  return Math.round(40 * Math.pow(1.36, safe - 1));
}

export function getUpgradeCost(
  def: { baseCost: number; costScale: number },
  currentLevel: number,
  fleetScale = 1,
): number {
  return Math.round(def.baseCost * Math.pow(def.costScale, currentLevel) * fleetScale);
}
