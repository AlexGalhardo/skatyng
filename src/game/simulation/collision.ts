import { PHYSICS_CONFIG, SCORING_CONFIG } from "../config/constants.ts";
import type { ObstacleEntity, PlayerState } from "./types.ts";

export interface SurfaceEvaluation {
	groundY: number;
	onRamp: boolean;
	onElevatedSurface: boolean;
}

export interface CollisionOutcome {
	hitObstacle: ObstacleEntity | null;
	nearMissObstacles: ObstacleEntity[];
}

export function getPlayerHeight(player: Readonly<PlayerState>): number {
	return player.duckTimer > 0
		? PHYSICS_CONFIG.playerDuckHeight
		: PHYSICS_CONFIG.playerStandHeight;
}

/**
 * Computes the highest walkable surface under the skater (road = 0, ramp incline, or van roof).
 */
export function evaluateSupportSurface(
	player: Readonly<PlayerState>,
	obstacles: readonly ObstacleEntity[],
): SurfaceEvaluation {
	let groundY = 0;
	let onRamp = false;
	let onElevatedSurface = false;

	const playerLeft = player.x - PHYSICS_CONFIG.playerHalfWidth * 0.85;
	const playerRight = player.x + PHYSICS_CONFIG.playerHalfWidth * 0.85;
	const playerFront = player.z + PHYSICS_CONFIG.playerHalfLength;
	const playerBack = player.z - PHYSICS_CONFIG.playerHalfLength;

	for (const obs of obstacles) {
		if (obs.cleared) {
			continue;
		}
		if (obs.kind !== "ramp" && obs.kind !== "van") {
			continue;
		}

		const obsLeft = obs.x - obs.width * 0.52;
		const obsRight = obs.x + obs.width * 0.52;
		if (playerRight < obsLeft || playerLeft > obsRight) {
			continue;
		}

		const obsStartZ = obs.z - obs.length * 0.5;
		const obsEndZ = obs.z + obs.length * 0.5;
		if (playerFront < obsStartZ || playerBack > obsEndZ) {
			continue;
		}

		if (obs.kind === "ramp") {
			const progress = Math.max(0, Math.min(1, (player.z - obsStartZ) / obs.length));
			const rampY = progress * obs.height;
			if (rampY >= groundY && player.y >= rampY - 0.85) {
				groundY = rampY;
				onRamp = true;
				onElevatedSurface = rampY > 0.35;
			}
		} else if (obs.kind === "van") {
			const roofY = obs.height;
			// Allow landing smoothly on top of a van roof if skater's feet are near/above roof height.
			if (player.y >= roofY - 0.52 && roofY > groundY) {
				groundY = roofY;
				onElevatedSurface = true;
			}
		}
	}

	return { groundY, onRamp, onElevatedSurface };
}

/**
 * Evaluates obstacle collisions and stylish near-miss clearances.
 */
export function evaluateObstacleCollisions(
	player: Readonly<PlayerState>,
	obstacles: readonly ObstacleEntity[],
): CollisionOutcome {
	const nearMissObstacles: ObstacleEntity[] = [];

	if (player.turboActive || player.invulnerableTimer > 0) {
		return { hitObstacle: null, nearMissObstacles };
	}

	// Slight forgiving hitbox bevel keeps fast carving crisp and fair.
	const pHalfW = PHYSICS_CONFIG.playerHalfWidth * 0.88;
	const pHalfL = PHYSICS_CONFIG.playerHalfLength * 0.85;
	const pMinX = player.x - pHalfW;
	const pMaxX = player.x + pHalfW;
	const pMinZ = player.z - pHalfL;
	const pMaxZ = player.z + pHalfL;
	const pMinY = player.y + 0.06;
	const pMaxY = player.y + getPlayerHeight(player);

	for (const obs of obstacles) {
		if (obs.cleared || obs.kind === "ramp") {
			continue;
		}

		const obsHalfW = obs.width * 0.45;
		const obsHalfL = obs.length * 0.47;
		const oMinX = obs.x - obsHalfW;
		const oMaxX = obs.x + obsHalfW;
		const oMinZ = obs.z - obsHalfL;
		const oMaxZ = obs.z + obsHalfL;
		const oMinY = obs.bottomY;
		const oMaxY = obs.bottomY + obs.height;

		const overlapsX = pMaxX > oMinX && pMinX < oMaxX;
		const overlapsZ = pMaxZ > oMinZ && pMinZ < oMaxZ;
		const overlapsY = pMaxY > oMinY && pMinY < oMaxY;

		if (overlapsX && overlapsZ && overlapsY) {
			// If skater is clearly riding on top of a van roof, do not count as a crash.
			if (obs.kind === "van" && player.y >= oMaxY - 0.46) {
				continue;
			}
			return { hitObstacle: obs, nearMissObstacles: [] };
		}

		// Near-miss check: skater just passed the obstacle center with a tight clearance.
		if (!obs.nearMissAwarded && player.z > oMaxZ && player.z - oMaxZ < 2.2) {
			const dx = Math.max(0, oMinX - pMaxX, pMinX - oMaxX);
			const dy = Math.max(0, oMinY - pMaxY, pMinY - oMaxY);
			const closeSide = dx > 0 && dx <= SCORING_CONFIG.nearMissLateralMargin && overlapsY;
			const closeVertical =
				overlapsX && dy > 0 && dy <= SCORING_CONFIG.nearMissVerticalMargin;
			if (closeSide || closeVertical) {
				nearMissObstacles.push(obs);
			}
		}
	}

	return { hitObstacle: null, nearMissObstacles };
}
