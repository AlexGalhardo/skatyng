import type { BiomeId } from "../config/biomes.ts";
import { LANES, PHYSICS_CONFIG, laneToX, type LaneIndex } from "../config/constants.ts";
import {
	UPGRADE_DEFINITIONS,
	createDefaultUpgrades,
	getUpgradeCost,
	type UpgradeId,
	type UpgradeLevels,
} from "../config/upgrades.ts";
import { SkatyngSimulation } from "../simulation/engine.ts";
import { SeededRng } from "../simulation/rng.ts";
import type {
	ObstacleEntity,
	PlayerActionInput,
	PowerUpKind,
	SimulationEvent,
	SimulationSnapshot,
} from "../simulation/types.ts";
import { HistoryStore, type StorageLike } from "../storage/history-store.ts";

export type BotSkillProfile = "novice" | "intermediate" | "expert";

interface SkillParams {
	reactionCooldown: number;
	lookaheadSeconds: number;
	mistakeChance: number;
	useManualShield: boolean;
	collectibleWeight: number;
	coinHunter: boolean;
}

const SKILL_PROFILES: Record<BotSkillProfile, SkillParams> = {
	novice: {
		reactionCooldown: 0.28,
		lookaheadSeconds: 0.5,
		mistakeChance: 0.14,
		useManualShield: false,
		collectibleWeight: 0.2,
		coinHunter: false,
	},
	intermediate: {
		reactionCooldown: 0.11,
		lookaheadSeconds: 0.85,
		mistakeChance: 0.025,
		useManualShield: true,
		collectibleWeight: 0.65,
		coinHunter: false,
	},
	expert: {
		reactionCooldown: 0,
		lookaheadSeconds: 1.4,
		mistakeChance: 0,
		useManualShield: true,
		collectibleWeight: 2.8,
		coinHunter: true,
	},
};

export class SkatyngPlaytestBot {
	private readonly profile: BotSkillProfile;
	private readonly params: SkillParams;
	private readonly rng: SeededRng;
	private cooldown = 0;
	private laneSwitchCooldown = 0;
	private lastSwitchDir: -1 | 0 | 1 = 0;
	private reverseCooldown = 0;

	public constructor(profile: BotSkillProfile, seed: number) {
		this.profile = profile;
		this.params = SKILL_PROFILES[profile];
		this.rng = new SeededRng(seed ^ 0x51a7c0de);
	}

	public decide(snapshot: SimulationSnapshot, dt: number): PlayerActionInput | null {
		if (snapshot.mode !== "playing") {
			return null;
		}
		if (this.laneSwitchCooldown > 0) {
			this.laneSwitchCooldown = Math.max(0, this.laneSwitchCooldown - dt);
		}
		if (this.reverseCooldown > 0) {
			this.reverseCooldown = Math.max(0, this.reverseCooldown - dt);
		}
		if (this.profile === "expert") {
			return this.decideExpert(snapshot);
		}

		this.cooldown -= dt;
		if (this.cooldown > 0) {
			return null;
		}

		const player = snapshot.player;
		const speed = snapshot.speed;

		// Activate manual Board Shield when charged and not already shielded
		if (
			this.params.useManualShield &&
			snapshot.shieldCharge >= 100 &&
			!snapshot.activePowerUps.some((p) => p.kind === "shield")
		) {
			this.cooldown = this.params.reactionCooldown;
			return "shield";
		}

		// Simulate occasional human reaction slip for lower skill profiles
		if (this.params.mistakeChance > 0 && this.rng.chance(this.params.mistakeChance)) {
			this.cooldown = this.params.reactionCooldown * 1.15;
			return null;
		}

		const lookaheadMeters = Math.max(14, speed * this.params.lookaheadSeconds);

		// Immediate jump / duck reflex for current lane obstacles
		const immediateInLane = this.findImmediateObstacle(snapshot, player.targetLane);
		if (immediateInLane && !player.turboActive) {
			const frontDist = immediateInLane.z - immediateInLane.length * 0.5 - player.z;
			const jumpWindow = Math.max(4.8, speed * 0.3);
			const duckWindow = Math.max(4.6, speed * 0.28);

			if (
				immediateInLane.kind === "barrier_low" &&
				frontDist > 0.2 &&
				frontDist <= jumpWindow
			) {
				if (player.grounded) {
					this.cooldown = this.params.reactionCooldown;
					return "jump";
				}
			}
			if (
				immediateInLane.kind === "overhead_sign" &&
				frontDist > 0.2 &&
				frontDist <= duckWindow
			) {
				if (player.duckTimer <= 0.12) {
					this.cooldown = this.params.reactionCooldown;
					return "duck";
				}
			}
		}

		// Score all 3 lanes for safety + collectibles
		let bestLane: LaneIndex = player.targetLane;
		let bestScore = Number.NEGATIVE_INFINITY;

		for (const lane of LANES) {
			const score = this.evaluateLane(snapshot, lane, lookaheadMeters);
			if (score > bestScore) {
				bestScore = score;
				bestLane = lane;
			}
		}

		if (bestLane !== player.targetLane) {
			// Leave short recovery so an immediate jump/duck after lane switch still lands cleanly
			this.cooldown = Math.min(this.params.reactionCooldown, 0.04);
			return bestLane < player.targetLane ? "left" : "right";
		}

		// Coin-hunter jump: snatch elevated coin arcs or floating power-ups in our current safe lane
		if (this.params.coinHunter && player.grounded && !player.turboActive) {
			const jumpReachZ = Math.max(4.5, speed * 0.24);
			const hasHighCollectible = snapshot.coinEntities.some(
				(c) =>
					!c.collected &&
					c.lane === player.targetLane &&
					c.y >= 1.75 &&
					c.y <= 3.1 &&
					c.z - player.z > 1.2 &&
					c.z - player.z <= jumpReachZ,
			);
			const hasOverheadAhead =
				immediateInLane?.kind === "overhead_sign" &&
				immediateInLane.z - immediateInLane.length * 0.5 - player.z < jumpReachZ + 5;
			if (hasHighCollectible && !hasOverheadAhead) {
				this.cooldown = this.params.reactionCooldown;
				return "jump";
			}
		}

		return null;
	}

	/**
	 * Everest-grade dynamic-programming path planner for the Expert AI:
	 * Evaluates a multi-slice forward reachability grid so S-weaves, ramps, van roofs,
	 * barriers, and ski gantries are navigated safely at 128 km/h while maximizing coins & score.
	 */
	private decideExpert(snapshot: SimulationSnapshot): PlayerActionInput | null {
		const player = snapshot.player;
		const speed = snapshot.speed;
		const pz = player.z;

		// 1. Always keep Board Shield up whenever charged
		if (
			snapshot.shieldCharge >= 100 &&
			!snapshot.activePowerUps.some((p) => p.kind === "shield")
		) {
			return "shield";
		}

		// 2. During Turbo Glide, ground obstacles are harmless — weave purely for sky coins!
		if (player.turboActive) {
			let bestLane: LaneIndex = player.targetLane;
			let bestVal = Number.NEGATIVE_INFINITY;
			const lookahead = Math.max(20, speed * 0.9);
			for (const lane of LANES) {
				let val = lane === player.targetLane ? 1.5 : -Math.abs(lane - player.targetLane);
				for (const c of snapshot.coinEntities) {
					if (c.collected || c.lane !== lane) {
						continue;
					}
					const dz = c.z - pz;
					if (dz > 0.5 && dz < lookahead) {
						val += 12 * (1.2 - dz / lookahead);
					}
				}
				if (val > bestVal) {
					bestVal = val;
					bestLane = lane;
				}
			}
			if (bestLane !== player.targetLane && this.laneSwitchCooldown <= 0) {
				const settledInLane = Math.abs(player.x - laneToX(player.targetLane)) < 0.35;
				if (settledInLane) {
					this.laneSwitchCooldown = 0.28;
					return bestLane < player.targetLane ? "left" : "right";
				}
			}
			return null;
		}

		// 3. Immediate survival reflexes (exact physics timing for barrier_low & overhead_sign)
		const hasSprings = snapshot.activePowerUps.some((p) => p.kind === "springs");
		const checkLanes: LaneIndex[] =
			player.lane === player.targetLane
				? [player.targetLane]
				: [player.targetLane, player.lane];
		const underOverheadNow = snapshot.obstacles.some(
			(obs) =>
				!obs.cleared &&
				obs.kind === "overhead_sign" &&
				(obs.lane === player.lane || obs.lane === player.targetLane) &&
				obs.z - obs.length * 0.5 <= pz + 2.0 &&
				obs.z + obs.length * 0.5 >= pz - 0.85,
		);
		for (const laneToCheck of checkLanes) {
			const immediate = this.findImmediateObstacle(snapshot, laneToCheck);
			if (!immediate) {
				continue;
			}
			const frontDist = immediate.z - immediate.length * 0.5 - pz;
			// Jump peaks at t = 0.319s (normal) / 0.433s (Air Springs).
			const jumpWindow = Math.max(4.4, speed * (hasSprings ? 0.32 : 0.25));
			const duckWindow = Math.max(5.5, speed * 0.3);

			if (
				immediate.kind === "barrier_low" &&
				frontDist > -0.25 &&
				frontDist <= jumpWindow &&
				!player.onRamp &&
				!underOverheadNow &&
				player.y < 1.0
			) {
				if (player.grounded) {
					return "jump";
				}
			}

			// If airborne & descending too low right before an upcoming barrier, fast-fall early to land & re-jump!
			if (
				immediate.kind === "barrier_low" &&
				!player.grounded &&
				player.vy < -2 &&
				frontDist > speed * 0.14 &&
				frontDist <= speed * 0.38 &&
				player.y < 1.4
			) {
				return "duck";
			}

			// Fast-fall earlier when airborne high above a ski gantry so we land & tuck before impact!
			const gantryAirWindow = Math.max(8.5, speed * 0.44);
			if (
				immediate.kind === "overhead_sign" &&
				frontDist > -0.25 &&
				((!player.grounded && player.y > 0.25 && frontDist <= gantryAirWindow) ||
					(player.grounded && player.duckTimer < 0.3 && frontDist <= duckWindow))
			) {
				return "duck";
			}
		}

		// If airborne and an overhead_sign is coming up ahead, fast-fall back to the road
		// ONLY when there is no barrier_low between us and that overhead_sign!
		if (!player.grounded && !player.onRamp && !player.onElevatedSurface && player.vy < 6) {
			const nextOverhead = snapshot.obstacles.find(
				(obs) =>
					!obs.cleared &&
					(obs.lane === player.lane || obs.lane === player.targetLane) &&
					obs.kind === "overhead_sign" &&
					obs.z - obs.length * 0.5 > pz + 0.5 &&
					obs.z - obs.length * 0.5 <= pz + Math.max(14, speed * 0.42),
			);
			if (nextOverhead) {
				const barrierBeforeOverhead = snapshot.obstacles.some(
					(obs) =>
						!obs.cleared &&
						(obs.lane === player.lane || obs.lane === player.targetLane) &&
						obs.kind !== "overhead_sign" &&
						obs.z + obs.length * 0.5 >= pz - 0.6 &&
						obs.z < nextOverhead.z,
				);
				if (!barrierBeforeOverhead) {
					return "duck";
				}
			}
		}

		// 4. Fine-grained 1.5m-slice backward Dynamic Programming over the next 54m
		const sliceLen = 1.5;
		const numSlices = 36;
		const DEAD = -1e6;

		// At laneSwitchRate = 18, clearing a lane takes only ~0.04s (~2m at 50 m/s)
		const switchMarginZ = Math.max(1.5, speed * 0.048);
		const switchSlices = Math.max(1, Math.ceil(switchMarginZ / sliceLen));

		const cellScore: number[][] = [];
		const cellHardBlocked: boolean[][] = [];

		for (let s = 0; s < numSlices; s += 1) {
			const zStart = pz + s * sliceLen - (s === 0 ? 0.35 : 0);
			const zEnd = pz + (s + 1) * sliceLen + 0.2;
			const rowScore = [0, 0, 0];
			const rowBlocked = [false, false, false];

			for (let li = 0; li < 3; li += 1) {
				const lane = LANES[li]!;
				let blocked = false;
				let penalty = 0;
				let reward = 0;

				for (const obs of snapshot.obstacles) {
					if (obs.cleared || obs.lane !== lane) {
						continue;
					}
					const oStart = obs.z - obs.length * 0.5;
					const oEnd = obs.z + obs.length * 0.5;
					if (oEnd < zStart || oStart > zEnd) {
						continue;
					}

					if (obs.kind === "boulder") {
						if (s > 0 || player.y < obs.height - 0.1) {
							blocked = true;
						}
					} else if (obs.kind === "van") {
						const alignedInLane = Math.abs(player.x - laneToX(lane)) < 0.55;
						const onRoofNow =
							(player.y >= obs.height - 0.45 && alignedInLane) ||
							(player.onRamp && alignedInLane);
						const minRampLead = alignedInLane ? 0.5 : Math.max(6.5, speed * 0.32);
						const hasValidRampAhead = snapshot.obstacles.some(
							(other) =>
								!other.cleared &&
								other.kind === "ramp" &&
								other.lane === lane &&
								other.z - other.length * 0.5 > pz + minRampLead &&
								obs.z - other.z > 0 &&
								obs.z - other.z <= 8.8,
						);
						const chainedFromElevatedVan = snapshot.obstacles.some(
							(other) =>
								!other.cleared &&
								other.kind === "van" &&
								other.id !== obs.id &&
								Math.abs(other.lane - lane) <= 1 &&
								obs.z - other.z > 0 &&
								obs.z - other.z <= 8.2 &&
								(player.y >= other.height - 0.45 ||
									(player.onRamp &&
										Math.abs(player.x - laneToX(other.lane)) < 0.55)),
						);
						if (onRoofNow || hasValidRampAhead || chainedFromElevatedVan) {
							reward += 10;
						} else {
							blocked = true;
						}
					} else if (obs.kind === "ramp") {
						const alignedInLane = Math.abs(player.x - laneToX(lane)) < 0.55;
						const minRampLead = alignedInLane
							? -obs.length
							: Math.max(6.5, speed * 0.32);
						if (!alignedInLane && oStart <= pz + minRampLead && player.y < 1.5) {
							blocked = true;
						} else {
							reward += 12;
						}
					} else if (obs.kind === "barrier_low") {
						// While airborne from a jump (not on a van roof), avoid switching into a close barrier_low
						// (prefer an overhead_sign lane where fast-fall -> tuck is instant and 100% safe!).
						if (
							!player.grounded &&
							!player.onElevatedSurface &&
							oStart - pz > 1.5 &&
							oStart - pz < Math.max(16, speed * 0.42)
						) {
							penalty += 220;
						} else {
							penalty += 2.0;
						}
					} else if (obs.kind === "overhead_sign") {
						// Strongly avoid dropping from an elevated van roof into a close ski gantry;
						// from a normal jump, fast-falling into an overhead_sign is fast and safe!
						if (player.onElevatedSurface && oStart - pz < Math.max(14, speed * 0.36)) {
							penalty += 260;
						} else {
							penalty += 2.0;
						}
					}
				}

				if (!blocked) {
					const perkValues: Record<PowerUpKind, number> = {
						magnet: 72,
						multiplier: 68,
						turbo: 64,
						shield: 60,
						springs: 44,
					};
					for (const p of snapshot.powerUpEntities) {
						if (p.collected || p.lane !== lane) {
							continue;
						}
						if (p.z >= zStart && p.z < zEnd) {
							reward += perkValues[p.kind];
						}
					}
					for (const c of snapshot.coinEntities) {
						if (c.collected || c.lane !== lane) {
							continue;
						}
						if (c.z >= zStart && c.z < zEnd) {
							reward += 10;
						}
					}
				}

				rowBlocked[li] = blocked;
				rowScore[li] = blocked ? DEAD : reward - penalty;
			}

			cellScore.push(rowScore);
			cellHardBlocked.push(rowBlocked);
		}

		// Add an early-warning gradient in front of every hard blocker so the bot switches lanes
		// smoothly 10–15m EARLY instead of procrastinating until the final frame before impact!
		const leadSlices = Math.max(4, Math.ceil((speed * 0.35) / sliceLen));
		for (let s = 1; s < numSlices; s += 1) {
			for (let li = 0; li < 3; li += 1) {
				if (!cellHardBlocked[s]![li]) {
					continue;
				}
				for (let back = 1; back <= leadSlices && s - back >= 0; back += 1) {
					if (!cellHardBlocked[s - back]![li]) {
						const urgency = (leadSlices + 1 - back) / leadSlices;
						cellScore[s - back]![li] =
							cellScore[s - back]![li]! - urgency * urgency * 45;
					}
				}
			}
		}

		// Backward DP: staying in lane advances 1 slice; switching 1 lane lands at s + switchSlices
		const dp: number[][] = Array.from({ length: numSlices }, () => [DEAD, DEAD, DEAD]);
		for (let li = 0; li < 3; li += 1) {
			dp[numSlices - 1]![li] = cellScore[numSlices - 1]![li]!;
		}

		const discount = 0.96;
		for (let s = numSlices - 2; s >= 0; s -= 1) {
			for (let li = 0; li < 3; li += 1) {
				if (cellHardBlocked[s]![li]) {
					dp[s]![li] = DEAD;
					continue;
				}
				let bestNext = dp[s + 1]![li]!;

				const arriveSlice = Math.min(numSlices - 1, s + switchSlices);
				for (const delta of [-1, 1] as const) {
					const nextLi = li + delta;
					if (nextLi < 0 || nextLi > 2) {
						continue;
					}
					let transitionSafe = true;
					for (let k = Math.min(numSlices - 1, s + 1); k <= arriveSlice; k += 1) {
						if (cellHardBlocked[k]![nextLi]) {
							transitionSafe = false;
							break;
						}
					}
					if (!transitionSafe) {
						continue;
					}
					const nextVal = dp[arriveSlice]![nextLi]!;
					if (nextVal <= DEAD / 2) {
						continue;
					}
					const candidate = nextVal - 3.5;
					if (candidate > bestNext) {
						bestNext = candidate;
					}
				}

				dp[s]![li] = bestNext <= DEAD / 2 ? DEAD : cellScore[s]![li]! + discount * bestNext;
			}
		}

		const curIdx = player.targetLane + 1;
		let curCriticalBlocked = false;
		let curPlannedBlocked = false;
		const criticalWindow = Math.min(numSlices - 1, switchSlices + 2);
		for (let k = 0; k <= Math.min(numSlices - 1, leadSlices); k += 1) {
			if (cellHardBlocked[k]![curIdx]) {
				if (k <= criticalWindow) {
					curCriticalBlocked = true;
				}
				curPlannedBlocked = true;
				break;
			}
		}
		const curCriticalDanger = curCriticalBlocked || dp[0]![curIdx]! <= DEAD / 2;
		const curImmediateDanger = curCriticalDanger || curPlannedBlocked;

		let bestTargetIdx = curIdx;
		// When current lane is safe, require a clear collectible advantage (+18) before carving
		// so the bot rides smooth, natural lines instead of jittering left/right for tiny score diffs.
		const voluntaryHysteresis = curImmediateDanger ? 0 : 18;
		let bestTotal = dp[0]![curIdx]! + voluntaryHysteresis;

		for (const delta of [-1, 1] as const) {
			const li = curIdx + delta;
			if (li < 0 || li > 2) {
				continue;
			}
			const targetLane = LANES[li]!;
			let adjSafe = true;
			const startK = curImmediateDanger ? 1 : 0;
			for (let k = startK; k <= Math.min(numSlices - 1, switchSlices); k += 1) {
				if (cellHardBlocked[k]![li]) {
					adjSafe = false;
					break;
				}
			}
			if (!adjSafe) {
				continue;
			}
			// Never voluntarily switch INTO a lane with a barrier_low too close to jump over
			// (unless we're already high enough in mid-air or escaping immediate lethal danger!)
			const tooCloseBarrierInTarget = snapshot.obstacles.some((obs) => {
				if (obs.cleared || obs.lane !== targetLane || obs.kind !== "barrier_low") {
					return false;
				}
				const front = obs.z - obs.length * 0.5 - pz;
				return (
					front > -0.4 &&
					front < Math.max(4.0, speed * 0.16) &&
					(player.y < 1.15 || (!player.grounded && player.vy < 0 && player.y < 1.6))
				);
			});
			// Never voluntarily switch off an elevated van roof directly into a close ski gantry!
			const tooCloseGantryWhileElevated =
				player.y >= 1.35 &&
				snapshot.obstacles.some((obs) => {
					if (obs.cleared || obs.lane !== targetLane || obs.kind !== "overhead_sign") {
						return false;
					}
					const front = obs.z - obs.length * 0.5 - pz;
					return front > -0.4 && front < Math.max(16, speed * 0.44);
				});
			if ((tooCloseBarrierInTarget || tooCloseGantryWhileElevated) && !curImmediateDanger) {
				continue;
			}
			const score = dp[0]![li]! - (curImmediateDanger ? 0.5 : 4.0);
			if (score > bestTotal) {
				bestTotal = score;
				bestTargetIdx = li;
			}
		}

		// Emergency escape if curIdx is dead and immediate switchSlices had a tight overlap:
		// pick whichever adjacent lane is clear at slice 0 & 1 and has the best DP score.
		if (bestTotal <= DEAD / 2) {
			let fallbackIdx = curIdx;
			let fallbackVal = DEAD;
			for (const delta of [-1, 1] as const) {
				const li = curIdx + delta;
				if (li < 0 || li > 2) {
					continue;
				}
				if (!cellHardBlocked[0]![li] && dp[1]![li]! > fallbackVal) {
					fallbackVal = dp[1]![li]!;
					fallbackIdx = li;
				}
			}
			bestTargetIdx = fallbackIdx;
		}

		// Emergency: only block pre-jump if a hard blocker is literally within 0.065s (~3.5m) of impact!
		const imminentHardBlockerInCur = snapshot.obstacles.some((obs) => {
			if (obs.cleared || obs.lane !== player.targetLane) {
				return false;
			}
			if (obs.kind !== "boulder" && obs.kind !== "van") {
				return false;
			}
			const front = obs.z - obs.length * 0.5 - pz;
			return (
				front > -0.4 && front < Math.max(2.6, speed * 0.065) && player.y < obs.height - 0.45
			);
		});

		// Pre-jump trick for 100–128 km/h tight gaps (like summit_sprint_finale):
		// Even if a van is still blocking the adjacent lane right now, jump in the open current lane
		// BEFORE the van passes so we are already airborne at y > 1.5m when we switch into the barrier lane!
		if (
			!imminentHardBlockerInCur &&
			player.grounded &&
			!player.onRamp &&
			!underOverheadNow &&
			!cellHardBlocked[0]![curIdx]
		) {
			const mustJumpAdjacentBarrier = snapshot.obstacles.some((obs) => {
				if (obs.cleared || obs.kind !== "barrier_low") {
					return false;
				}
				if (Math.abs(obs.lane - player.targetLane) !== 1) {
					return false;
				}
				const front = obs.z - obs.length * 0.5 - pz;
				if (front < speed * 0.08 || front > Math.max(5.2, speed * 0.25)) {
					return false;
				}
				// Either we are already switching into obs.lane, OR our current lane is blocked at obs.z
				const switchingIntoIt =
					bestTargetIdx !== curIdx && LANES[bestTargetIdx] === obs.lane;
				const curBlockedAtObsZ = snapshot.obstacles.some(
					(b) =>
						!b.cleared &&
						b.lane === player.targetLane &&
						(b.kind === "boulder" || b.kind === "van") &&
						Math.abs(b.z - obs.z) < 4.5,
				);
				return switchingIntoIt || curBlockedAtObsZ;
			});
			if (mustJumpAdjacentBarrier) {
				return "jump";
			}
		}

		if (bestTargetIdx !== curIdx) {
			const dir: -1 | 1 = bestTargetIdx < curIdx ? -1 : 1;
			const isReversal = this.lastSwitchDir !== 0 && dir !== this.lastSwitchDir;
			const settledInLane = Math.abs(player.x - laneToX(player.targetLane)) < 0.25;

			if (curCriticalDanger) {
				this.laneSwitchCooldown = 0.14;
				this.lastSwitchDir = dir;
				this.reverseCooldown = 0.4;
				return dir < 0 ? "left" : "right";
			}
			if (curPlannedBlocked && settledInLane && this.laneSwitchCooldown <= 0) {
				this.laneSwitchCooldown = 0.24;
				this.lastSwitchDir = dir;
				this.reverseCooldown = 0.42;
				return dir < 0 ? "left" : "right";
			}
			if (
				!curImmediateDanger &&
				settledInLane &&
				this.laneSwitchCooldown <= 0 &&
				(!isReversal || this.reverseCooldown <= 0)
			) {
				this.laneSwitchCooldown = 0.42;
				this.lastSwitchDir = dir;
				this.reverseCooldown = 0.55;
				return dir < 0 ? "left" : "right";
			}
		}

		// 5. Safe coin-hunter jump ONLY when completely clear of obstacles for the next 30m+
		if (player.grounded && !player.onRamp && !player.onElevatedSurface && !hasSprings) {
			const jumpReachZ = Math.max(4.4, speed * 0.22);
			const hasHighCoin = snapshot.coinEntities.some(
				(c) =>
					!c.collected &&
					c.lane === player.targetLane &&
					c.y >= 1.8 &&
					c.y <= 3.0 &&
					c.z - pz > 1.2 &&
					c.z - pz <= jumpReachZ,
			);
			const clearHorizon = Math.max(24, speed * 0.85);
			const unsafeToJump = snapshot.obstacles.some((obs) => {
				if (obs.cleared || obs.lane !== player.targetLane) {
					return false;
				}
				const front = obs.z - obs.length * 0.5 - pz;
				return front > -0.5 && front < clearHorizon;
			});
			if (hasHighCoin && !unsafeToJump) {
				return "jump";
			}
		}

		return null;
	}

	private findImmediateObstacle(
		snapshot: SimulationSnapshot,
		lane: LaneIndex,
	): ObstacleEntity | null {
		const pz = snapshot.player.z;
		let closest: ObstacleEntity | null = null;
		let minFront = Number.POSITIVE_INFINITY;
		for (const obs of snapshot.obstacles) {
			if (obs.cleared || obs.lane !== lane) {
				continue;
			}
			const front = obs.z - obs.length * 0.5 - pz;
			if (front >= -0.4 && front < minFront) {
				minFront = front;
				closest = obs;
			}
		}
		return closest;
	}

	private evaluateLane(
		snapshot: SimulationSnapshot,
		lane: LaneIndex,
		lookaheadMeters: number,
	): number {
		const player = snapshot.player;
		const pz = player.z;
		const stayBonus = this.params.coinHunter ? 1.2 : 2.5;
		const switchCost = this.params.coinHunter ? 0.9 : 1.6;
		let score =
			lane === player.targetLane
				? stayBonus
				: -Math.abs(lane - player.targetLane) * switchCost;
		let hasHardBlocker = false;

		// During Turbo Glide, ground obstacles cannot hurt the skater — focus 100% on sky coins!
		if (!player.turboActive) {
			for (const obs of snapshot.obstacles) {
				if (obs.cleared || obs.lane !== lane) {
					continue;
				}
				const front = obs.z - obs.length * 0.5 - pz;
				const back = obs.z + obs.length * 0.5 - pz;
				if (back < -0.5 || front > lookaheadMeters) {
					continue;
				}
				const closeness = 1 - Math.max(0, front) / lookaheadMeters;

				if (obs.kind === "ramp") {
					// Expert bot actively seeks launch ramps for high-value van rooftop coin lines & perks
					score += (this.params.coinHunter ? 18 : 8) * closeness;
					continue;
				}

				if (obs.kind === "van") {
					const hasRampFeeder = snapshot.obstacles.some(
						(other) =>
							!other.cleared &&
							other.kind === "ramp" &&
							other.lane === lane &&
							obs.z - other.z > 0 &&
							obs.z - other.z <= 8.5,
					);
					if (player.y >= obs.height - 0.45 || hasRampFeeder) {
						score += (this.params.coinHunter ? 10 : 4) * closeness;
					} else {
						hasHardBlocker = true;
						score -= 240 * (0.4 + closeness * 1.6);
					}
					continue;
				}

				if (obs.kind === "boulder") {
					hasHardBlocker = true;
					score -= 240 * (0.4 + closeness * 1.6);
					continue;
				}

				// Expert bot comfortably jumps barriers & ducks gantries to collect coin lines over/under them
				if (obs.kind === "barrier_low" || obs.kind === "overhead_sign") {
					const penalty = this.params.coinHunter ? 3.5 : 22;
					score -= penalty * (0.25 + closeness);
				}
			}

			// Guard against 2-lane jump crossing directly into an immediate obstacle in center lane
			if (Math.abs(lane - player.targetLane) === 2) {
				const midBlocked = snapshot.obstacles.some((obs) => {
					if (obs.cleared || obs.lane !== 0 || obs.kind === "ramp") {
						return false;
					}
					const front = obs.z - obs.length * 0.5 - pz;
					const back = obs.z + obs.length * 0.5 - pz;
					return back >= -0.4 && front <= Math.max(8, snapshot.speed * 0.25);
				});
				if (midBlocked) {
					score -= 180;
				}
			}
		}

		// Reward collectibles heavily in safe lanes (score & coin maximization!)
		if (this.params.collectibleWeight > 0 && !hasHardBlocker) {
			const perkPriority: Record<PowerUpKind, number> = {
				magnet: 28,
				multiplier: 27,
				turbo: 25,
				shield: 22,
				springs: 19,
			};
			for (const p of snapshot.powerUpEntities) {
				if (p.collected || p.lane !== lane) {
					continue;
				}
				const dz = p.z - pz;
				if (dz > 0 && dz < lookaheadMeters * 0.9) {
					const baseVal = this.params.coinHunter ? perkPriority[p.kind] : 24;
					score +=
						baseVal * this.params.collectibleWeight * (1.15 - dz / lookaheadMeters);
				}
			}

			const coinWindow = player.turboActive ? lookaheadMeters * 0.95 : lookaheadMeters * 0.78;
			for (const c of snapshot.coinEntities) {
				if (c.collected || c.lane !== lane) {
					continue;
				}
				const dz = c.z - pz;
				if (dz > 0 && dz < coinWindow) {
					const proximity = 1.25 - dz / coinWindow;
					const coinVal = this.params.coinHunter ? 4.2 * proximity : 1.6;
					score += coinVal * this.params.collectibleWeight;
				}
			}
		}

		return score;
	}
}

export interface PlaytestBatchOptions {
	profile: BotSkillProfile;
	runCount: number;
	baseSeed?: number;
	upgrades?: Partial<UpgradeLevels>;
	maxDistanceMeters?: number;
	maxDurationSeconds?: number;
}

export interface PlaytestBatchReport {
	profile: BotSkillProfile;
	runCount: number;
	upgrades: UpgradeLevels;
	wallClockMs: number;
	totalSimulatedSeconds: number;
	totalTicks: number;
	ticksPerSecond: number;
	distance: {
		min: number;
		mean: number;
		p50: number;
		p90: number;
		max: number;
	};
	avgScore: number;
	avgCoins: number;
	avgNearMisses: number;
	avgTopSpeedKmh: number;
	survivalRates: {
		m250: number;
		m500: number;
		km1: number;
		km2: number;
		km3_5: number;
		km5: number;
	};
	perksCollected: Record<PowerUpKind, number>;
	manualShieldActivations: number;
	shieldSaves: number;
	crashCauses: Record<string, number>;
	biomesReached: Record<BiomeId, number>;
	difficultyMilestonesReached: Record<number, number>;
	audioEventCounts: Record<SimulationEvent["type"], number>;
}

function createEmptyEventCounts(): Record<SimulationEvent["type"], number> {
	return {
		lane_switch: 0,
		jump: 0,
		land: 0,
		duck: 0,
		coin: 0,
		powerup: 0,
		shield_activate: 0,
		shield_break: 0,
		near_miss: 0,
		new_best: 0,
		biome_enter: 0,
		difficulty_milestone: 0,
		crash: 0,
	};
}

export function runPlaytestBatch(options: PlaytestBatchOptions): PlaytestBatchReport {
	const baseSeed = options.baseSeed ?? 10000;
	const maxDist = options.maxDistanceMeters ?? 5500;
	const maxDur = options.maxDurationSeconds ?? 180;
	const dt = PHYSICS_CONFIG.fixedStepSeconds;

	const distances: number[] = [];
	let sumScore = 0;
	let sumCoins = 0;
	let sumNearMisses = 0;
	let sumTopSpeed = 0;
	let totalSimSeconds = 0;
	let totalTicks = 0;
	let manualShieldActivations = 0;
	let shieldSaves = 0;

	const perksCollected: Record<PowerUpKind, number> = {
		magnet: 0,
		multiplier: 0,
		springs: 0,
		shield: 0,
		turbo: 0,
	};
	const crashCauses: Record<string, number> = {};
	const biomesReached: Record<BiomeId, number> = {
		alpine_summit: 0,
		amazon_forest: 0,
		blue_forest: 0,
		swamp: 0,
		drought: 0,
		pine_ridge: 0,
		sunset_canyon: 0,
		twilight_valley: 0,
	};
	const difficultyMilestonesReached: Record<number, number> = {
		0: 0,
		1: 0,
		2: 0,
		3: 0,
		4: 0,
	};
	const audioEventCounts = createEmptyEventCounts();

	const startMs = performance.now();
	const sim = new SkatyngSimulation({
		seed: baseSeed,
		personalBestDistance: 250,
		upgrades: options.upgrades,
	});
	const resolvedUpgrades: UpgradeLevels = { ...sim.getUpgrades() };

	for (let i = 0; i < options.runCount; i += 1) {
		const seed = baseSeed + i * 7919;
		sim.setPersonalBestDistance(250);
		sim.startRun(seed);
		const bot = new SkatyngPlaytestBot(options.profile, seed);

		const runBiomes = new Set<BiomeId>(["alpine_summit"]);
		let maxTierReached = 0;

		while (true) {
			const snap = sim.getSnapshot();
			if (snap.mode !== "playing") {
				break;
			}
			if (snap.distanceMeters >= maxDist || snap.elapsedSeconds >= maxDur) {
				break;
			}

			const action = bot.decide(snap, dt);
			if (action) {
				sim.queueAction(action);
			}

			const events = sim.step(dt);
			totalTicks += 1;
			totalSimSeconds += dt;

			for (const ev of events) {
				audioEventCounts[ev.type] += 1;
				if (ev.type === "powerup") {
					perksCollected[ev.kind] += 1;
				} else if (ev.type === "shield_activate" && ev.manual) {
					manualShieldActivations += 1;
				} else if (ev.type === "shield_break") {
					shieldSaves += 1;
				} else if (ev.type === "biome_enter") {
					runBiomes.add(ev.biomeId);
				} else if (ev.type === "difficulty_milestone") {
					maxTierReached = Math.max(maxTierReached, ev.tier);
				}
			}
		}

		const finalSnap = sim.getSnapshot();
		const finalDist = finalSnap.distanceMeters;
		distances.push(finalDist);
		sumScore += finalSnap.score;
		sumCoins += finalSnap.coins;
		sumNearMisses += finalSnap.nearMisses;
		sumTopSpeed += finalSnap.topSpeedKmh;

		const cause = finalSnap.summary?.crashCause ?? "Survived Cap";
		crashCauses[cause] = (crashCauses[cause] ?? 0) + 1;

		for (const b of runBiomes) {
			biomesReached[b] += 1;
		}
		for (let t = 0; t <= maxTierReached; t += 1) {
			difficultyMilestonesReached[t] = (difficultyMilestonesReached[t] ?? 0) + 1;
		}
	}

	const wallClockMs = Math.max(1, performance.now() - startMs);
	distances.sort((a, b) => a - b);
	const n = Math.max(1, distances.length);
	const pct = (p: number): number => distances[Math.min(n - 1, Math.floor(n * p))] ?? 0;
	const survivalAt = (threshold: number): number =>
		Number(((distances.filter((d) => d >= threshold).length / n) * 100).toFixed(2));

	return {
		profile: options.profile,
		runCount: options.runCount,
		upgrades: resolvedUpgrades,
		wallClockMs: Number(wallClockMs.toFixed(1)),
		totalSimulatedSeconds: Number(totalSimSeconds.toFixed(1)),
		totalTicks,
		ticksPerSecond: Math.round((totalTicks / wallClockMs) * 1000),
		distance: {
			min: distances[0] ?? 0,
			mean: Math.round(distances.reduce((acc, v) => acc + v, 0) / n),
			p50: pct(0.5),
			p90: pct(0.9),
			max: distances[n - 1] ?? 0,
		},
		avgScore: Math.round(sumScore / n),
		avgCoins: Number((sumCoins / n).toFixed(1)),
		avgNearMisses: Number((sumNearMisses / n).toFixed(2)),
		avgTopSpeedKmh: Number((sumTopSpeed / n).toFixed(1)),
		survivalRates: {
			m250: survivalAt(250),
			m500: survivalAt(500),
			km1: survivalAt(1000),
			km2: survivalAt(2000),
			km3_5: survivalAt(3500),
			km5: survivalAt(5000),
		},
		perksCollected,
		manualShieldActivations,
		shieldSaves,
		crashCauses,
		biomesReached,
		difficultyMilestonesReached,
		audioEventCounts,
	};
}

class InMemoryStorage implements StorageLike {
	private map = new Map<string, string>();
	public getItem(key: string): string | null {
		return this.map.get(key) ?? null;
	}
	public setItem(key: string, value: string): void {
		this.map.set(key, value);
	}
}

export interface CareerProgressionReport {
	runsSimulated: number;
	totalUpgradesPurchased: number;
	finalUpgrades: UpgradeLevels;
	remainingCoinBank: number;
	earlyAvgScore: number;
	lateAvgScore: number;
	earlyAvgDistance: number;
	lateAvgDistance: number;
	bestDistanceMeters: number;
	bestScore: number;
}

/**
 * Simulates a full roguelite career: starting from 0 coins and Lv 0 upgrades,
 * playing runs, banking coins in HistoryStore, and buying upgrades as soon as affordable.
 */
export function runRogueliteCareerSimulation(
	runsSimulated: number,
	profile: BotSkillProfile = "intermediate",
	baseSeed = 88000,
): CareerProgressionReport {
	const store = new HistoryStore(new InMemoryStorage());
	const sim = new SkatyngSimulation({
		seed: baseSeed,
		personalBestDistance: 0,
		upgrades: createDefaultUpgrades(),
	});
	const dt = PHYSICS_CONFIG.fixedStepSeconds;
	let totalUpgradesPurchased = 0;

	const scores: number[] = [];
	const distances: number[] = [];
	const upgradeOrder: UpgradeId[] = UPGRADE_DEFINITIONS.map((d) => d.id);

	for (let r = 0; r < runsSimulated; r += 1) {
		const seed = baseSeed + r * 4999;
		sim.setPersonalBestDistance(store.getBestDistance());
		sim.setUpgrades(store.getUpgrades());
		sim.startRun(seed);
		const bot = new SkatyngPlaytestBot(profile, seed);

		while (true) {
			const snap = sim.getSnapshot();
			if (
				snap.mode !== "playing" ||
				snap.distanceMeters >= 5500 ||
				snap.elapsedSeconds >= 180
			) {
				break;
			}
			const action = bot.decide(snap, dt);
			if (action) {
				sim.queueAction(action);
			}
			sim.step(dt);
		}

		const finalSnap = sim.getSnapshot();
		const summary = finalSnap.summary ?? {
			distanceMeters: finalSnap.distanceMeters,
			score: finalSnap.score,
			coins: finalSnap.coins,
			nearMisses: finalSnap.nearMisses,
			topSpeedKmh: finalSnap.topSpeedKmh,
			durationSeconds: Number(finalSnap.elapsedSeconds.toFixed(1)),
			biomeId: finalSnap.biome.id,
			biomeName: finalSnap.biome.name,
			crashCause: "Survived Cap",
			isPersonalBest: finalSnap.distanceMeters > store.getBestDistance(),
		};
		store.recordRun(summary);
		scores.push(summary.score);
		distances.push(summary.distanceMeters);

		// Greedily buy cheapest available upgrade in round-robin priority
		let bought = true;
		while (bought) {
			bought = false;
			const levels = store.getUpgrades();
			let bestId: UpgradeId | null = null;
			let lowestCost = Number.POSITIVE_INFINITY;
			for (const id of upgradeOrder) {
				const cost = getUpgradeCost(id, levels[id]);
				if (cost !== null && cost <= store.getCoinBank() && cost < lowestCost) {
					lowestCost = cost;
					bestId = id;
				}
			}
			if (bestId) {
				const res = store.purchaseUpgrade(bestId);
				if (res.ok) {
					totalUpgradesPurchased += 1;
					bought = true;
				}
			}
		}
	}

	const sliceLen = Math.max(1, Math.floor(runsSimulated * 0.2));
	const avg = (arr: number[]): number =>
		Math.round(arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length));

	const prof = store.getProfile();
	return {
		runsSimulated,
		totalUpgradesPurchased,
		finalUpgrades: { ...prof.upgrades },
		remainingCoinBank: prof.coinBank,
		earlyAvgScore: avg(scores.slice(0, sliceLen)),
		lateAvgScore: avg(scores.slice(-sliceLen)),
		earlyAvgDistance: avg(distances.slice(0, sliceLen)),
		lateAvgDistance: avg(distances.slice(-sliceLen)),
		bestDistanceMeters: prof.stats.bestDistanceMeters,
		bestScore: prof.stats.bestScore,
	};
}
