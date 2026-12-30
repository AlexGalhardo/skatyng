export type BiomeId = "alpine_summit" | "pine_ridge" | "sunset_canyon" | "twilight_valley";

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

export const BIOMES: readonly BiomeDefinition[] = [
	{
		id: "alpine_summit",
		name: "Alpine Summit",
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
		id: "pine_ridge",
		name: "Pine Ridge",
		tagline: "Sunlit evergreen timber switchbacks",
		minDistance: 600,
		skyTopHex: 0x1d9bf0,
		skyHorizonHex: 0xbaf2e6,
		fogHex: 0xb9f0e2,
		sunHex: 0xfff3c4,
		ambientSkyHex: 0xd0f4de,
		ambientGroundHex: 0x5c6b57,
		roadHex: 0x3a434f,
		curbPrimaryHex: 0xffbe0b,
		curbSecondaryHex: 0xf8fafc,
		cliffHex: 0x8d6e63,
		snowCapHex: 0xd8f3dc,
		foliagePrimaryHex: 0x2b9348,
		foliageSecondaryHex: 0x55a630,
		accentBadgeClass: "bg-emerald-400 text-slate-950",
	},
	{
		id: "sunset_canyon",
		name: "Sunset Canyon",
		tagline: "Golden hour terracotta drop",
		minDistance: 1400,
		skyTopHex: 0x6c42d9,
		skyHorizonHex: 0xff9a76,
		fogHex: 0xffa680,
		sunHex: 0xffd166,
		ambientSkyHex: 0xffb5a7,
		ambientGroundHex: 0x6d3b47,
		roadHex: 0x3e394d,
		curbPrimaryHex: 0xff595e,
		curbSecondaryHex: 0xfff1d0,
		cliffHex: 0xd95d39,
		snowCapHex: 0xffcb77,
		foliagePrimaryHex: 0x709731,
		foliageSecondaryHex: 0x99b83c,
		accentBadgeClass: "bg-orange-400 text-slate-950",
	},
	{
		id: "twilight_valley",
		name: "Twilight Valley",
		tagline: "Electric alpine nightfall run",
		minDistance: 2400,
		skyTopHex: 0x18194a,
		skyHorizonHex: 0x6b3fa0,
		fogHex: 0x4c2d85,
		sunHex: 0xff8fab,
		ambientSkyHex: 0x7b61ff,
		ambientGroundHex: 0x231942,
		roadHex: 0x292b45,
		curbPrimaryHex: 0x00f5d4,
		curbSecondaryHex: 0xff4d8d,
		cliffHex: 0x41326e,
		snowCapHex: 0x9d8df1,
		foliagePrimaryHex: 0x00bbf9,
		foliageSecondaryHex: 0x00f5d4,
		accentBadgeClass: "bg-fuchsia-400 text-slate-950",
	},
] as const;

export const BIOME_CYCLE_DISTANCE = 3600;

export interface BiomeBlend {
	current: BiomeDefinition;
	next: BiomeDefinition;
	blend: number;
}

export function getBiomeForDistance(distanceMeters: number): BiomeDefinition {
	const wrapped = Math.max(0, distanceMeters) % BIOME_CYCLE_DISTANCE;
	let active: BiomeDefinition = BIOMES[0]!;
	for (const biome of BIOMES) {
		if (wrapped >= biome.minDistance) {
			active = biome;
		}
	}
	return active;
}

export function getBiomeBlend(distanceMeters: number): BiomeBlend {
	const wrapped = Math.max(0, distanceMeters) % BIOME_CYCLE_DISTANCE;
	let index = 0;
	for (let i = 0; i < BIOMES.length; i += 1) {
		const candidate = BIOMES[i];
		if (candidate && wrapped >= candidate.minDistance) {
			index = i;
		}
	}
	const current = BIOMES[index]!;
	const nextIndex = (index + 1) % BIOMES.length;
	const next = BIOMES[nextIndex]!;
	const nextStart = nextIndex === 0 ? BIOME_CYCLE_DISTANCE : next.minDistance;
	const transitionWindow = 140;
	const distanceToTransition = nextStart - wrapped;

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
