export type LaneIndex = -1 | 0 | 1;

export const LANES: readonly LaneIndex[] = [-1, 0, 1] as const;

export const ROAD_CONFIG = {
	laneWidth: 2.7,
	roadWidth: 9.6,
	guardrailOffset: 5.15,
	spawnHorizon: 165,
	despawnBehind: 22,
	initialSafeDistance: 36,
} as const;

export const PHYSICS_CONFIG = {
	fixedStepSeconds: 1 / 60,
	maxFrameDeltaSeconds: 0.05,
	baseSpeed: 24,
	maxSpeed: 62,
	speedRampDistance: 3200,
	turboSpeedMultiplier: 1.42,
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
	shieldClearAheadDistance: 20,
} as const;

export const OBSTACLE_SPECS = {
	barrier_low: {
		width: 2.15,
		height: 1.12,
		bottomY: 0,
		length: 0.72,
		rideableTop: false,
		label: "Road Barrier",
	},
	overhead_sign: {
		width: 2.45,
		height: 2.25,
		bottomY: 1.24,
		length: 0.85,
		rideableTop: false,
		label: "Ski Gantry",
	},
	van: {
		width: 2.18,
		height: 2.35,
		bottomY: 0,
		length: 6.6,
		rideableTop: true,
		label: "Mountain Van",
	},
	ramp: {
		width: 2.14,
		height: 2.35,
		bottomY: 0,
		length: 5.0,
		rideableTop: true,
		label: "Launch Ramp",
	},
	boulder: {
		width: 1.95,
		height: 2.2,
		bottomY: 0,
		length: 1.95,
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
	startingElevationMeters: 2450,
} as const;

export function laneToX(lane: LaneIndex): number {
	return lane * ROAD_CONFIG.laneWidth;
}

export function computeTargetSpeed(distanceMeters: number): number {
	const t = Math.max(0, distanceMeters) / PHYSICS_CONFIG.speedRampDistance;
	const ease = 1 - Math.exp(-t * 1.65);
	return PHYSICS_CONFIG.baseSpeed + (PHYSICS_CONFIG.maxSpeed - PHYSICS_CONFIG.baseSpeed) * ease;
}

export function computeDifficultyTier(distanceMeters: number): number {
	if (distanceMeters < 220) {
		return 0;
	}
	if (distanceMeters < 650) {
		return 1;
	}
	if (distanceMeters < 1300) {
		return 2;
	}
	if (distanceMeters < 2200) {
		return 3;
	}
	return 4;
}
