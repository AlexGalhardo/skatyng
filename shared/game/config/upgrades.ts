export type UpgradeId = "magnet" | "multiplier" | "shield" | "springs" | "turbo";

export interface UpgradeDefinition {
	id: UpgradeId;
	name: string;
	shortLabel: string;
	description: string;
	maxLevel: number;
	costs: readonly number[];
	effectSummary: (level: number) => string;
}

export type UpgradeLevels = Record<UpgradeId, number>;

export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_DEFINITIONS: readonly UpgradeDefinition[] = [
	{
		id: "magnet",
		name: "Magnet Coils",
		shortLabel: "MAG",
		description: "Extends Coin Magnet duration and widens coin pull radius.",
		maxLevel: MAX_UPGRADE_LEVEL,
		costs: [40, 90, 175, 300, 480],
		effectSummary: (level) =>
			`+${(level * 1.5).toFixed(1)}s duration, +${(level * 1.2).toFixed(1)}m pull`,
	},
	{
		id: "multiplier",
		name: "Score Booster",
		shortLabel: "2X+",
		description: "Permanently increases base run score multiplier.",
		maxLevel: MAX_UPGRADE_LEVEL,
		costs: [50, 110, 210, 360, 560],
		effectSummary: (level) => `+${(level * 0.2).toFixed(1)}x base multiplier`,
	},
	{
		id: "shield",
		name: "Titanium Shield",
		shortLabel: "SHD",
		description: "Charges Board Shield faster and extends active shield duration.",
		maxLevel: MAX_UPGRADE_LEVEL,
		costs: [45, 100, 190, 320, 500],
		effectSummary: (level) =>
			`+${level * 15}% charge rate, +${(level * 1.5).toFixed(1)}s duration`,
	},
	{
		id: "springs",
		name: "Aero Springs",
		shortLabel: "AIR",
		description: "Extends Air Springs duration and increases jump input forgiveness.",
		maxLevel: MAX_UPGRADE_LEVEL,
		costs: [40, 85, 165, 280, 440],
		effectSummary: (level) =>
			`+${(level * 1.5).toFixed(1)}s duration, +${level * 20}ms coyote/buffer`,
	},
	{
		id: "turbo",
		name: "Turbo Thrusters",
		shortLabel: "JET",
		description: "Extends Turbo Glide flight and adds bonus coin value every run.",
		maxLevel: MAX_UPGRADE_LEVEL,
		costs: [55, 120, 225, 380, 600],
		effectSummary: (level) =>
			`+${(level * 1.0).toFixed(1)}s flight, +${level * 10}% coin score`,
	},
] as const;

export const UPGRADE_MAP: Readonly<Record<UpgradeId, UpgradeDefinition>> = {
	magnet: UPGRADE_DEFINITIONS[0]!,
	multiplier: UPGRADE_DEFINITIONS[1]!,
	shield: UPGRADE_DEFINITIONS[2]!,
	springs: UPGRADE_DEFINITIONS[3]!,
	turbo: UPGRADE_DEFINITIONS[4]!,
};

export function createDefaultUpgrades(): UpgradeLevels {
	return {
		magnet: 0,
		multiplier: 0,
		shield: 0,
		springs: 0,
		turbo: 0,
	};
}

export function sanitizeUpgrades(
	raw: Partial<Record<UpgradeId, unknown>> | undefined,
): UpgradeLevels {
	const base = createDefaultUpgrades();
	if (!raw) {
		return base;
	}
	for (const def of UPGRADE_DEFINITIONS) {
		const n = Number(raw[def.id]);
		if (Number.isFinite(n)) {
			base[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(n)));
		}
	}
	return base;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
	const def = UPGRADE_MAP[id];
	if (currentLevel < 0 || currentLevel >= def.maxLevel) {
		return null;
	}
	return def.costs[currentLevel] ?? null;
}

export interface ComputedUpgradeModifiers {
	magnetDurationBonus: number;
	magnetRadiusBonus: number;
	baseMultiplierBonus: number;
	shieldChargeFactor: number;
	shieldDurationBonus: number;
	springsDurationBonus: number;
	jumpForgivenessBonusSeconds: number;
	turboDurationBonus: number;
	coinScoreFactor: number;
}

export function computeUpgradeModifiers(levels: Readonly<UpgradeLevels>): ComputedUpgradeModifiers {
	return {
		magnetDurationBonus: levels.magnet * 1.5,
		magnetRadiusBonus: levels.magnet * 1.2,
		baseMultiplierBonus: levels.multiplier * 0.2,
		shieldChargeFactor: 1 + levels.shield * 0.15,
		shieldDurationBonus: levels.shield * 1.5,
		springsDurationBonus: levels.springs * 1.5,
		jumpForgivenessBonusSeconds: levels.springs * 0.02,
		turboDurationBonus: levels.turbo * 1.0,
		coinScoreFactor: 1 + levels.turbo * 0.1,
	};
}
