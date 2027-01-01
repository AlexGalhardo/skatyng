export type LaneIndex = -1 | 0 | 1;

export const LANES: readonly LaneIndex[] = [-1, 0, 1] as const;

export const ROAD_CONFIG = {
	laneWidth: 3.6,
	roadWidth: 13.6,
	guardrailOffset: 7.25,
	slopeDegrees: 30,
	spawnHorizon: 185,
	despawnBehind: 24,
	initialSafeDistance: 56,
} as const;

export const PHYSICS_CONFIG = {
	fixedStepSeconds: 1 / 60,
	maxFrameDeltaSeconds: 0.05,
	baseSpeed: 16,
	maxSpeed: 50,
	maxTurboSpeed: 75,
	speedRampDistance: 5600,
	turboSpeedMultiplier: 1.5,
	speedToKmhFactor: 2.0,

	laneSwitchRate: 18,
	gravity: -42,
	jumpVelocity: 13.4,
	springsJumpVelocity: 18.2,
	fastFallVelocity: -34,
	coyoteTimeSeconds: 0.085,
	inputBufferSeconds: 0.14,

	duckDurationSeconds: 0.68,
	fastFallDuckDurationSeconds: 0.5,

	playerHalfWidth: 0.44,
	playerHalfLength: 0.55,
	playerStandHeight: 1.82,
	playerDuckHeight: 0.82,

	turboAltitude: 5.2,
	turboAscendRate: 10,
	turboDescendInvulnSeconds: 1.6,
	shieldBreakInvulnSeconds: 1.4,
	shieldClearAheadDistance: 24,
} as const;

export const OBSTACLE_SPECS = {
	barrier_low: {
		width: 2.75,
		height: 1.12,
		bottomY: 0,
		length: 0.78,
		rideableTop: false,
		label: "Road Barrier",
	},
	overhead_sign: {
		width: 3.15,
		height: 2.25,
		bottomY: 1.24,
		length: 0.92,
		rideableTop: false,
		label: "Ski Gantry",
	},
	van: {
		width: 2.65,
		height: 2.35,
		bottomY: 0,
		length: 6.8,
		rideableTop: true,
		label: "Mountain Van",
	},
	ramp: {
		width: 2.75,
		height: 2.35,
		bottomY: 0,
		length: 5.2,
		rideableTop: true,
		label: "Launch Ramp",
	},
	boulder: {
		width: 2.45,
		height: 2.2,
		bottomY: 0,
		length: 2.15,
		rideableTop: false,
		label: "Alpine Boulder",
	},
} as const;

export const POWERUP_DURATIONS = {
	magnet: 10,
	multiplier: 12,
	springs: 10,
	shield: 14,
	turbo: 6,
} as const;

export const SCORING_CONFIG = {
	pointsPerMeter: 1.5,
	pointsPerCoin: 12,
	pointsPerNearMiss: 75,
	nearMissLateralMargin: 0.95,
	nearMissVerticalMargin: 0.65,
	coinCollectRadius: 1.25,
	magnetPullRadius: 13.5,
	magnetPullSpeed: 38,
	powerUpCollectRadius: 1.45,
	coinShieldCharge: 4,
	nearMissShieldCharge: 10,
	manualShieldDurationSeconds: 12,
	maxShieldCharge: 100,
	startingElevationMeters: 8849,
	everestGoalMeters: 8849,
} as const;

export interface DifficultyMilestone {
	tier: number;
	minDistanceMeters: number;
	label: string;
	targetSpeedMin: number;
	chunkBreathingGap: number;
}

export const DIFFICULTY_MILESTONES: readonly DifficultyMilestone[] = [
	{
		tier: 0,
		minDistanceMeters: 0,
		label: "Warmup Cruise",
		targetSpeedMin: 16,
		chunkBreathingGap: 24,
	},
	{
		tier: 1,
		minDistanceMeters: 475,
		label: "Foothill Carve",
		targetSpeedMin: 21,
		chunkBreathingGap: 18,
	},
	{
		tier: 2,
		minDistanceMeters: 1350,
		label: "1.35 KM Switchbacks",
		targetSpeedMin: 28,
		chunkBreathingGap: 13,
	},
	{
		tier: 3,
		minDistanceMeters: 2700,
		label: "2.7 KM Steep Drop",
		targetSpeedMin: 38,
		chunkBreathingGap: 9.5,
	},
	{
		tier: 4,
		minDistanceMeters: 4700,
		label: "4.7 KM Terminal Velocity",
		targetSpeedMin: 44,
		chunkBreathingGap: 6.5,
	},
] as const;

export function laneToX(lane: LaneIndex): number {
	return lane * ROAD_CONFIG.laneWidth;
}

/**
 * Smooth, gradual downhill speed curve (25% gentler ramp in v0.3.0):
 * - Starts gently at 16 m/s (32 km/h) so players have ample reaction time in the first km.
 * - Accelerates progressively across km milestones toward 50 m/s (100 km/h) ground max speed
 *   (and 75 m/s = 150 km/h max flying speed during Turbo Glide).
 */
export function computeTargetSpeed(distanceMeters: number): number {
	const d = Math.max(0, distanceMeters);
	const t = d / PHYSICS_CONFIG.speedRampDistance;
	// Gentle S-curve start (slow ramp in first ~550m) transitioning into exponential approach to maxSpeed
	const earlyBlend = 1 - Math.exp(-t * 1.45);
	const gentleStartFactor = Math.min(1, 0.55 + (d / 1600) * 0.45);
	const eased = earlyBlend * gentleStartFactor + (1 - gentleStartFactor) * Math.min(1, t * 0.9);
	return (
		PHYSICS_CONFIG.baseSpeed +
		(PHYSICS_CONFIG.maxSpeed - PHYSICS_CONFIG.baseSpeed) * Math.min(1, Math.max(0, eased))
	);
}

export function computeDifficultyTier(distanceMeters: number): number {
	const d = Math.max(0, distanceMeters);
	let tier = 0;
	for (const milestone of DIFFICULTY_MILESTONES) {
		if (d >= milestone.minDistanceMeters) {
			tier = milestone.tier;
		}
	}
	return tier;
}

export function getDifficultyMilestone(distanceMeters: number): DifficultyMilestone {
	const tier = computeDifficultyTier(distanceMeters);
	return DIFFICULTY_MILESTONES[tier] ?? DIFFICULTY_MILESTONES[0]!;
}

/**
 * Smoothly tightens breathing space between obstacle chunks as distance increases (25% gentler):
 * 24m at 0m -> ~17.5m at 1km -> ~12.5m at 2km -> 5.5m at 5.35km+.
 */
export function computeChunkBreathingGap(distanceMeters: number): number {
	const d = Math.max(0, distanceMeters);
	const norm = Math.min(1, d / 5350);
	const eased = 1 - (1 - norm) * (1 - norm);
	return Number((24 - (24 - 5.5) * eased).toFixed(2));
}
