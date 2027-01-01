export type BiomeId =
	| "alpine_summit"
	| "blue_forest"
	| "swamp"
	| "drought"
	| "pine_ridge"
	| "sunset_canyon"
	| "twilight_valley";

export interface BiomeDefinition {
	id: BiomeId;
	name: string;
	tagline: string;
	minDistance: number;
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
 * Core mountain-to-wilderness environment biomes that rotate randomly every 1,000 m:
 * 1. Alpine Snow (starting summit biome)
 * 2. Blue Forest (sapphire pines & luminous cobalt mist)
 * 3. Misty Swamp (emerald marsh & humid fog)
 * 4. Arid Drought (parched terracotta canyon & dust haze)
 */
export const BIOMES: readonly BiomeDefinition[] = [
	{
		id: "alpine_summit",
		name: "Alpine Snow",
		tagline: "Crisp high-altitude powder peaks",
		minDistance: 0,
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
		id: "blue_forest",
		name: "Blue Forest",
		tagline: "Mystical sapphire pines & cobalt mist",
		minDistance: 1000,
		skyTopHex: 0x0b2566,
		skyHorizonHex: 0x38bdf8,
		fogHex: 0x2e64b8,
		sunHex: 0xdbeafe,
		ambientSkyHex: 0x7dd3fc,
		ambientGroundHex: 0x1e3a5f,
		roadHex: 0x23324d,
		curbPrimaryHex: 0x38bdf8,
		curbSecondaryHex: 0xe0f2fe,
		cliffHex: 0x243b6b,
		snowCapHex: 0x93c5fd,
		foliagePrimaryHex: 0x0284c7,
		foliageSecondaryHex: 0x38bdf8,
		accentBadgeClass: "bg-blue-400 text-slate-950",
	},
	{
		id: "swamp",
		name: "Misty Swamp",
		tagline: "Murky emerald marsh & humid fog",
		minDistance: 2000,
		skyTopHex: 0x1e3a2f,
		skyHorizonHex: 0x6b8e78,
		fogHex: 0x4f7561,
		sunHex: 0xd9ed92,
		ambientSkyHex: 0x95d5b2,
		ambientGroundHex: 0x283618,
		roadHex: 0x2d3832,
		curbPrimaryHex: 0xa3e635,
		curbSecondaryHex: 0xd9f99d,
		cliffHex: 0x3e4c3a,
		snowCapHex: 0x6a8a52,
		foliagePrimaryHex: 0x2d6a4f,
		foliageSecondaryHex: 0x52b788,
		accentBadgeClass: "bg-lime-400 text-slate-950",
	},
	{
		id: "drought",
		name: "Arid Drought",
		tagline: "Parched sun-baked canyon & dust haze",
		minDistance: 3000,
		skyTopHex: 0x9a3412,
		skyHorizonHex: 0xfbbf24,
		fogHex: 0xe8a86b,
		sunHex: 0xfff3b0,
		ambientSkyHex: 0xfde68a,
		ambientGroundHex: 0x7c2d12,
		roadHex: 0x5c4b3f,
		curbPrimaryHex: 0xf97316,
		curbSecondaryHex: 0xfef3c7,
		cliffHex: 0xb45309,
		snowCapHex: 0xe9c46a,
		foliagePrimaryHex: 0x8f7e3a,
		foliageSecondaryHex: 0xb59e4c,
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
