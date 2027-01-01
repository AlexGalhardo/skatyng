export type BiomeId =
	| "alpine_summit"
	| "amazon_forest"
	| "swamp"
	| "drought"
	| "blue_forest"
	| "pine_ridge"
	| "sunset_canyon"
	| "twilight_valley";

export interface BiomeDefinition {
	id: BiomeId;
	name: string;
	tagline: string;
	minDistance: number;
	/** 0 = flat horizon (Amazon / Pantanal), 0.35 = low Sertão mesas, 1 = tall Everest peaks */
	mountainFactor: number;
	/** 0 = dry terrain shoulders, 1 = Pantanal flooded lakes on both sides of the road */
	floodWaterFactor: number;
	skyTopHex: number;
	skyHorizonHex: number;
	fogHex: number;
	sunHex: number;
	ambientSkyHex: number;
	ambientGroundHex: number;
	roadHex: number;
	curbPrimaryHex: number;
	curbSecondaryHex: number;
	cliffHex: number;
	snowCapHex: number;
	foliagePrimaryHex: number;
	foliageSecondaryHex: number;
	accentBadgeClass: string;
}

/**
 * 4 distinct environment biomes rotating randomly every 1,000 m:
 * 1. Alpine Snow (Mount Everest snowy peaks — starting biome)
 * 2. Amazon Rainforest (lush green tropical canopy & dense foliage, no mountains)
 * 3. Pantanal Wetlands (flooded lakes, shimmering shallow water & low green marsh plants)
 * 4. Sertão Drought (Brazilian Northeast arid lands in yellow, orange, red & brown)
 */
export const BIOMES: readonly BiomeDefinition[] = [
	{
		id: "alpine_summit",
		name: "Alpine Snow",
		tagline: "Crisp high-altitude Everest powder peaks",
		minDistance: 0,
		mountainFactor: 1.0,
		floodWaterFactor: 0.0,
		skyTopHex: 0x2692ff,
		skyHorizonHex: 0xa6e3ff,
		fogHex: 0xa8e4ff,
		sunHex: 0xfff8e1,
		ambientSkyHex: 0xc2ecff,
		ambientGroundHex: 0x4b6584,
		roadHex: 0x3b4456,
		curbPrimaryHex: 0xff6b35,
		curbSecondaryHex: 0xf8fafc,
		cliffHex: 0x6f86a8,
		snowCapHex: 0xf8fbff,
		foliagePrimaryHex: 0x1b998b,
		foliageSecondaryHex: 0x2ec4b6,
		accentBadgeClass: "bg-sky-400 text-slate-950",
	},
	{
		id: "amazon_forest",
		name: "Amazon Rainforest",
		tagline: "Dense emerald jungle canopy & lush tropical flora",
		minDistance: 1000,
		mountainFactor: 0.0,
		floodWaterFactor: 0.0,
		skyTopHex: 0x0ea5e9,
		skyHorizonHex: 0x9ef0b8,
		fogHex: 0x6ee7b7,
		sunHex: 0xfef9c3,
		ambientSkyHex: 0xa7f3d0,
		ambientGroundHex: 0x14532d,
		roadHex: 0x2f3e34,
		curbPrimaryHex: 0x22c55e,
		curbSecondaryHex: 0xecfccb,
		cliffHex: 0x1b4332,
		snowCapHex: 0x2d6a4f,
		foliagePrimaryHex: 0x15803d,
		foliageSecondaryHex: 0x22c55e,
		accentBadgeClass: "bg-emerald-400 text-slate-950",
	},
	{
		id: "swamp",
		name: "Pantanal Wetlands",
		tagline: "Flooded lakes, lily pads & low marsh vegetation",
		minDistance: 2000,
		mountainFactor: 0.0,
		floodWaterFactor: 1.0,
		skyTopHex: 0x0f766e,
		skyHorizonHex: 0x99f6e4,
		fogHex: 0x5eead4,
		sunHex: 0xfef08a,
		ambientSkyHex: 0xa7f3d0,
		ambientGroundHex: 0x134e4a,
		roadHex: 0x33413c,
		curbPrimaryHex: 0x84cc16,
		curbSecondaryHex: 0xe2f8d5,
		cliffHex: 0x1e4d3b,
		snowCapHex: 0x3f6212,
		foliagePrimaryHex: 0x3f8f29,
		foliageSecondaryHex: 0x65a30d,
		accentBadgeClass: "bg-teal-400 text-slate-950",
	},
	{
		id: "drought",
		name: "Sertão Drought",
		tagline: "Sun-baked red earth, ochre dust & caatinga scrub",
		minDistance: 3000,
		mountainFactor: 0.35,
		floodWaterFactor: 0.0,
		skyTopHex: 0xb91c1c,
		skyHorizonHex: 0xfbbf24,
		fogHex: 0xf59e0b,
		sunHex: 0xfef08a,
		ambientSkyHex: 0xfde047,
		ambientGroundHex: 0x7c2d12,
		roadHex: 0x5c3a21,
		curbPrimaryHex: 0xea580c,
		curbSecondaryHex: 0xfef08a,
		cliffHex: 0x9a3412,
		snowCapHex: 0xd97706,
		foliagePrimaryHex: 0x92400e,
		foliageSecondaryHex: 0xca8a04,
		accentBadgeClass: "bg-amber-400 text-slate-950",
	},
] as const;

/** Biomes switch randomly every 1,000 meters (deterministic per runSeed). */
export const BIOME_SEGMENT_DISTANCE = 1000;
export const BIOME_CYCLE_DISTANCE = BIOME_SEGMENT_DISTANCE * BIOMES.length;

export interface BiomeBlend {
	current: BiomeDefinition;
	next: BiomeDefinition;
	blend: number;
}

function hashSeedSegment(runSeed: number, segmentIndex: number): number {
	let h = (Math.imul(runSeed | 0, 0x9e3779b1) ^ Math.imul(segmentIndex + 1, 0x85ebca6b)) >>> 0;
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
	return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Picks a deterministic pseudo-random biome for each 1,000 m segment:
 * - Segment 0 (0–999 m) always starts on Alpine Snow (Mount Everest summit).
 * - Every subsequent 1,000 m segment picks randomly from the remaining biomes
 *   so the same biome never repeats twice in a row.
 */
function getBiomeIndexForSegment(segmentIndex: number, runSeed: number): number {
	if (segmentIndex <= 0 || BIOMES.length <= 1) {
		return 0;
	}
	let prevIndex = 0;
	const poolSize = BIOMES.length - 1;
	for (let seg = 1; seg <= segmentIndex; seg += 1) {
		const offset = 1 + (hashSeedSegment(runSeed, seg) % poolSize);
		prevIndex = (prevIndex + offset) % BIOMES.length;
	}
	return prevIndex;
}

export function getBiomeForDistance(distanceMeters: number, runSeed = 1337): BiomeDefinition {
	const segmentIndex = Math.floor(Math.max(0, distanceMeters) / BIOME_SEGMENT_DISTANCE);
	const index = getBiomeIndexForSegment(segmentIndex, runSeed);
	return BIOMES[index] ?? BIOMES[0]!;
}

export function getBiomeBlend(distanceMeters: number, runSeed = 1337): BiomeBlend {
	const clamped = Math.max(0, distanceMeters);
	const segmentIndex = Math.floor(clamped / BIOME_SEGMENT_DISTANCE);
	const segmentProgress = clamped - segmentIndex * BIOME_SEGMENT_DISTANCE;

	const current = BIOMES[getBiomeIndexForSegment(segmentIndex, runSeed)] ?? BIOMES[0]!;
	const next = BIOMES[getBiomeIndexForSegment(segmentIndex + 1, runSeed)] ?? BIOMES[0]!;

	const transitionWindow = 140;
	const distanceToTransition = BIOME_SEGMENT_DISTANCE - segmentProgress;

	if (distanceToTransition < transitionWindow) {
		const raw = 1 - Math.max(0, distanceToTransition) / transitionWindow;
		return {
			current,
			next,
			blend: raw * raw * (3 - 2 * raw),
		};
	}

	return { current, next, blend: 0 };
}
