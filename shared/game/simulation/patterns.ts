import { LANES, OBSTACLE_SPECS, laneToX, type LaneIndex } from "../config/constants.ts";
import type { SeededRng } from "./rng.ts";
import type { ObstacleKind, PowerUpKind } from "./types.ts";

export interface PatternObstacleSpec {
	kind: ObstacleKind;
	lane: LaneIndex;
	zOffset: number;
}

export interface PatternCoinSpec {
	lane: LaneIndex;
	zOffset: number;
	y: number;
}

export interface PatternPowerUpSlot {
	lane: LaneIndex;
	zOffset: number;
	y: number;
}

export interface PatternTemplate {
	id: string;
	name: string;
	minTier: number;
	maxTier: number;
	length: number;
	mirrorable: boolean;
	obstacles: readonly PatternObstacleSpec[];
	coins: readonly PatternCoinSpec[];
	powerUpSlot?: PatternPowerUpSlot;
}

function coinLine(
	lane: LaneIndex,
	startZ: number,
	count: number,
	spacing = 2.4,
	y = 0.9,
): PatternCoinSpec[] {
	const result: PatternCoinSpec[] = [];
	for (let i = 0; i < count; i += 1) {
		result.push({ lane, zOffset: startZ + i * spacing, y });
	}
	return result;
}

function coinJumpArc(
	lane: LaneIndex,
	centerZ: number,
	baseY = 0.9,
	peakY = 2.35,
): PatternCoinSpec[] {
	const offsets = [-3.2, -1.6, 0, 1.6, 3.2];
	return offsets.map((dz, idx) => {
		const norm = (idx - 2) / 2;
		const y = peakY - norm * norm * (peakY - baseY);
		return { lane, zOffset: centerZ + dz, y: Number(y.toFixed(2)) };
	});
}

export const PATTERN_TEMPLATES: readonly PatternTemplate[] = [
	{
		id: "gentle_intro_coins",
		name: "Summit Welcome Cruise",
		minTier: 0,
		maxTier: 0,
		length: 36,
		mirrorable: true,
		obstacles: [
			{ kind: "boulder", lane: -1, zOffset: 12 },
			{ kind: "barrier_low", lane: 1, zOffset: 26 },
		],
		coins: [...coinLine(0, 8, 5, 2.4, 0.9), ...coinJumpArc(1, 26)],
		powerUpSlot: { lane: 0, zOffset: 26, y: 1.1 },
	},
	{
		id: "easy_single_hurdle",
		name: "Foothill Ollie Practice",
		minTier: 0,
		maxTier: 1,
		length: 36,
		mirrorable: true,
		obstacles: [
			{ kind: "barrier_low", lane: 0, zOffset: 11 },
			{ kind: "boulder", lane: 1, zOffset: 25 },
		],
		coins: [...coinJumpArc(0, 11), ...coinLine(-1, 21, 4, 2.4, 0.9)],
		powerUpSlot: { lane: -1, zOffset: 25, y: 1.1 },
	},
	{
		id: "easy_gantry_cruise",
		name: "Alpine Gate Glide",
		minTier: 0,
		maxTier: 1,
		length: 38,
		mirrorable: true,
		obstacles: [
			{ kind: "overhead_sign", lane: 0, zOffset: 12 },
			{ kind: "van", lane: -1, zOffset: 27 },
		],
		coins: [...coinLine(0, 8, 4, 2.3, 0.65), ...coinLine(1, 23, 5, 2.3, 0.9)],
		powerUpSlot: { lane: 1, zOffset: 27, y: 1.1 },
	},
	{
		id: "warmup_slalom",
		name: "Alpine Warmup Slalom",
		minTier: 0,
		maxTier: 2,
		length: 34,
		mirrorable: true,
		obstacles: [
			{ kind: "barrier_low", lane: 0, zOffset: 10 },
			{ kind: "boulder", lane: -1, zOffset: 22 },
			{ kind: "boulder", lane: 1, zOffset: 22 },
		],
		coins: [...coinJumpArc(0, 10), ...coinLine(0, 18, 5, 2.2, 0.9)],
		powerUpSlot: { lane: 1, zOffset: 10, y: 1.1 },
	},
	{
		id: "gantry_tuck_run",
		name: "Ski-Lift Tuck Alley",
		minTier: 1,
		maxTier: 4,
		length: 36,
		mirrorable: true,
		obstacles: [
			{ kind: "overhead_sign", lane: -1, zOffset: 10 },
			{ kind: "overhead_sign", lane: 0, zOffset: 10 },
			{ kind: "barrier_low", lane: 1, zOffset: 10 },
			{ kind: "overhead_sign", lane: 0, zOffset: 24 },
			{ kind: "boulder", lane: 1, zOffset: 24 },
		],
		coins: [...coinLine(0, 6, 4, 2.2, 0.65), ...coinLine(-1, 20, 5, 2.2, 0.9)],
		powerUpSlot: { lane: 0, zOffset: 24, y: 0.7 },
	},
	{
		id: "ramp_camper_express",
		name: "Camper Roof Express",
		minTier: 1,
		maxTier: 4,
		length: 42,
		mirrorable: true,
		obstacles: [
			{ kind: "ramp", lane: 0, zOffset: 10 },
			{ kind: "van", lane: 0, zOffset: 15.95 },
			{ kind: "van", lane: 0, zOffset: 22.95 },
			{ kind: "boulder", lane: -1, zOffset: 15 },
			{ kind: "barrier_low", lane: 1, zOffset: 20 },
			{ kind: "overhead_sign", lane: -1, zOffset: 31 },
		],
		coins: [...coinLine(0, 14, 7, 2.1, 3.15), ...coinLine(1, 10, 4, 2.3, 0.9)],
		powerUpSlot: { lane: 0, zOffset: 25.5, y: 3.35 },
	},
	{
		id: "twin_van_channel",
		name: "Twin Van Corridor",
		minTier: 1,
		maxTier: 4,
		length: 38,
		mirrorable: true,
		obstacles: [
			{ kind: "van", lane: -1, zOffset: 13 },
			{ kind: "van", lane: 1, zOffset: 13 },
			{ kind: "barrier_low", lane: 0, zOffset: 14 },
			{ kind: "overhead_sign", lane: 0, zOffset: 27 },
			{ kind: "boulder", lane: -1, zOffset: 27 },
		],
		coins: [...coinJumpArc(0, 14), ...coinLine(0, 23, 5, 2.1, 0.65)],
		powerUpSlot: { lane: 1, zOffset: 27, y: 1.1 },
	},
	{
		id: "hurdle_rhythm",
		name: "Ollie Rhythm Section",
		minTier: 1,
		maxTier: 3,
		length: 38,
		mirrorable: true,
		obstacles: [
			{ kind: "barrier_low", lane: -1, zOffset: 9 },
			{ kind: "barrier_low", lane: 0, zOffset: 9 },
			{ kind: "barrier_low", lane: 1, zOffset: 9 },
			{ kind: "boulder", lane: 0, zOffset: 22 },
			{ kind: "barrier_low", lane: -1, zOffset: 24 },
			{ kind: "overhead_sign", lane: 1, zOffset: 24 },
		],
		coins: [...coinJumpArc(0, 9), ...coinJumpArc(-1, 24)],
		powerUpSlot: { lane: 1, zOffset: 24, y: 0.72 },
	},
	{
		id: "switchback_weave",
		name: "Alpine Switchback Weave",
		minTier: 1,
		maxTier: 4,
		length: 44,
		mirrorable: true,
		obstacles: [
			{ kind: "van", lane: -1, zOffset: 11 },
			{ kind: "boulder", lane: 0, zOffset: 11 },
			{ kind: "van", lane: 1, zOffset: 23 },
			{ kind: "overhead_sign", lane: 0, zOffset: 23 },
			{ kind: "boulder", lane: -1, zOffset: 34 },
			{ kind: "barrier_low", lane: 0, zOffset: 34 },
			{ kind: "boulder", lane: 1, zOffset: 34 },
		],
		coins: [
			...coinLine(1, 8, 4, 2.2, 0.9),
			...coinLine(0, 20, 4, 2.1, 0.65),
			...coinJumpArc(0, 34),
		],
		powerUpSlot: { lane: -1, zOffset: 23, y: 1.1 },
	},
	{
		id: "double_ramp_rooftop",
		name: "Double Roofline Transfer",
		minTier: 1,
		maxTier: 4,
		length: 46,
		mirrorable: true,
		obstacles: [
			{ kind: "ramp", lane: -1, zOffset: 9 },
			{ kind: "van", lane: -1, zOffset: 14.95 },
			{ kind: "van", lane: 0, zOffset: 21.95 },
			{ kind: "van", lane: 0, zOffset: 28.95 },
			{ kind: "boulder", lane: 1, zOffset: 15 },
			{ kind: "barrier_low", lane: 1, zOffset: 28 },
			{ kind: "overhead_sign", lane: -1, zOffset: 35 },
		],
		coins: [...coinLine(-1, 12.5, 4, 2.1, 3.15), ...coinLine(0, 20, 6, 2.2, 3.15)],
		powerUpSlot: { lane: 0, zOffset: 31, y: 3.35 },
	},
	{
		id: "pincer_gauntlet",
		name: "Downhill Pincer Gauntlet",
		minTier: 2,
		maxTier: 4,
		length: 44,
		mirrorable: true,
		obstacles: [
			{ kind: "overhead_sign", lane: -1, zOffset: 10 },
			{ kind: "van", lane: 0, zOffset: 12 },
			{ kind: "barrier_low", lane: 1, zOffset: 10 },
			{ kind: "boulder", lane: -1, zOffset: 23 },
			{ kind: "boulder", lane: 1, zOffset: 23 },
			{ kind: "overhead_sign", lane: 0, zOffset: 25 },
			{ kind: "ramp", lane: 1, zOffset: 31 },
			{ kind: "van", lane: 1, zOffset: 36.95 },
			{ kind: "barrier_low", lane: -1, zOffset: 36 },
		],
		coins: [
			...coinJumpArc(1, 10),
			...coinLine(0, 21, 5, 2.0, 0.65),
			...coinLine(1, 34, 4, 2.0, 3.15),
		],
		powerUpSlot: { lane: 1, zOffset: 38.5, y: 3.35 },
	},
	{
		id: "rockfall_chicanes",
		name: "Rockfall Chicane",
		minTier: 2,
		maxTier: 4,
		length: 42,
		mirrorable: true,
		obstacles: [
			{ kind: "boulder", lane: -1, zOffset: 9 },
			{ kind: "boulder", lane: 0, zOffset: 9 },
			{ kind: "barrier_low", lane: 1, zOffset: 14 },
			{ kind: "boulder", lane: 0, zOffset: 21 },
			{ kind: "boulder", lane: 1, zOffset: 21 },
			{ kind: "overhead_sign", lane: -1, zOffset: 27 },
			{ kind: "van", lane: -1, zOffset: 35 },
			{ kind: "van", lane: 1, zOffset: 35 },
		],
		coins: [
			...coinJumpArc(1, 14),
			...coinLine(-1, 24, 4, 2.0, 0.65),
			...coinLine(0, 32, 4, 2.1, 0.95),
		],
		powerUpSlot: { lane: 0, zOffset: 35, y: 1.15 },
	},
	{
		id: "summit_sprint_finale",
		name: "Summit Express Sprint",
		minTier: 3,
		maxTier: 4,
		length: 48,
		mirrorable: true,
		obstacles: [
			{ kind: "ramp", lane: 0, zOffset: 8 },
			{ kind: "van", lane: 0, zOffset: 13.95 },
			{ kind: "van", lane: -1, zOffset: 13.95 },
			{ kind: "overhead_sign", lane: 1, zOffset: 14 },
			{ kind: "barrier_low", lane: 0, zOffset: 24 },
			{ kind: "boulder", lane: -1, zOffset: 24 },
			{ kind: "boulder", lane: 1, zOffset: 24 },
			{ kind: "van", lane: 0, zOffset: 35 },
			{ kind: "overhead_sign", lane: -1, zOffset: 36 },
			{ kind: "barrier_low", lane: 1, zOffset: 36 },
		],
		coins: [...coinLine(0, 11, 5, 2.0, 3.15), ...coinJumpArc(0, 24), ...coinJumpArc(1, 36)],
		powerUpSlot: { lane: -1, zOffset: 36, y: 0.72 },
	},
] as const;

export const ALL_POWERUP_KINDS: readonly PowerUpKind[] = [
	"magnet",
	"multiplier",
	"springs",
	"shield",
	"turbo",
] as const;

export function mirrorLane(lane: LaneIndex, mirror: boolean): LaneIndex {
	if (!mirror || lane === 0) {
		return lane;
	}
	return (lane === -1 ? 1 : -1) as LaneIndex;
}

export function selectPatternForTier(
	tier: number,
	rng: SeededRng,
	lastPatternId: string | null,
): PatternTemplate {
	const eligible = PATTERN_TEMPLATES.filter(
		(template) => tier >= template.minTier && tier <= template.maxTier,
	);
	const pool = eligible.length > 0 ? eligible : PATTERN_TEMPLATES;
	const withoutRepeat =
		pool.length > 1 && lastPatternId
			? pool.filter((template) => template.id !== lastPatternId)
			: pool;
	return rng.pick(withoutRepeat);
}

/**
 * Verifies mathematically that a chunk template never forms an unsolvable full-road solid wall
 * across any Z slice. Used by automated tests to enforce the Rule of Solvability.
 */
export function isPatternSolvable(template: PatternTemplate): boolean {
	const step = 0.5;
	for (let z = 0; z <= template.length; z += step) {
		let solvableLaneCount = 0;
		for (const lane of LANES) {
			const covering = template.obstacles.filter((obs) => {
				if (obs.lane !== lane) {
					return false;
				}
				const halfLen = OBSTACLE_SPECS[obs.kind].length / 2;
				return z >= obs.zOffset - halfLen && z <= obs.zOffset + halfLen;
			});

			if (covering.length === 0) {
				solvableLaneCount += 1;
				continue;
			}

			// A lane is traversable if every overlapping obstacle there can be bypassed
			// (low barrier = jump, overhead_sign = duck, ramp = ride up) OR a van directly behind a ramp.
			const allBypassable = covering.every((obs) => {
				if (
					obs.kind === "barrier_low" ||
					obs.kind === "overhead_sign" ||
					obs.kind === "ramp"
				) {
					return true;
				}
				if (obs.kind === "van") {
					// Check if a ramp or another van in the same or adjacent lane feeds onto this van roof.
					return template.obstacles.some((feeder) => {
						if (feeder.kind !== "ramp" && feeder.kind !== "van") {
							return false;
						}
						const laneDelta = Math.abs(feeder.lane - obs.lane);
						const zGap = obs.zOffset - feeder.zOffset;
						return laneDelta <= 1 && zGap > 0 && zGap <= 8.5;
					});
				}
				return false;
			});

			if (allBypassable) {
				solvableLaneCount += 1;
			}
		}

		if (solvableLaneCount === 0) {
			return false;
		}
	}

	return true;
}

export function getObstacleWorldX(lane: LaneIndex): number {
	return laneToX(lane);
}
