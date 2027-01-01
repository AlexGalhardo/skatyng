import { getBiomeForDistance, type BiomeId } from "../config/biomes.ts";
import {
	OBSTACLE_SPECS,
	PHYSICS_CONFIG,
	POWERUP_DURATIONS,
	ROAD_CONFIG,
	SCORING_CONFIG,
	computeChunkBreathingGap,
	computeDifficultyTier,
	computeTargetSpeed,
	getDifficultyMilestone,
	laneToX,
	type LaneIndex,
} from "../config/constants.ts";
import {
	computeUpgradeModifiers,
	sanitizeUpgrades,
	type ComputedUpgradeModifiers,
	type UpgradeLevels,
} from "../config/upgrades.ts";
import { evaluateObstacleCollisions, evaluateSupportSurface } from "./collision.ts";
import { ALL_POWERUP_KINDS, mirrorLane, selectPatternForTier } from "./patterns.ts";
import { SeededRng } from "./rng.ts";
import type {
	ActivePowerUp,
	CoinEntity,
	GameMode,
	ObstacleEntity,
	PlayerActionInput,
	PlayerState,
	PowerUpEntity,
	PowerUpKind,
	RunSummary,
	SimulationEvent,
	SimulationSnapshot,
} from "./types.ts";

interface BufferedInput {
	action: PlayerActionInput;
	remaining: number;
}

export interface SimulationOptions {
	seed?: number;
	personalBestDistance?: number;
	upgrades?: Partial<UpgradeLevels>;
}

export class SkatyngSimulation {
	private mode: GameMode = "menu";
	private seed: number;
	private rng: SeededRng;
	private nextEntityId = 1;

	private elapsedSeconds = 0;
	private distanceMeters = 0;
	private scoreAccumulator = 0;
	private coins = 0;
	private nearMisses = 0;
	private speed: number = PHYSICS_CONFIG.baseSpeed;
	private topSpeedKmh: number = PHYSICS_CONFIG.baseSpeed * PHYSICS_CONFIG.speedToKmhFactor;
	private shieldCharge = 0;
	private coinStreak = 0;
	private coinStreakResetTimer = 0;
	private personalBestDistance = 0;
	private beatPersonalBest = false;
	private currentBiomeId: BiomeId = "alpine_summit";
	private currentDifficultyTier = 0;
	private upgradeLevels: UpgradeLevels;
	private upgradeMods: ComputedUpgradeModifiers;
	private summary: RunSummary | null = null;

	private nextChunkZ: number = ROAD_CONFIG.initialSafeDistance;
	private lastPatternId: string | null = null;
	private chunksSincePowerUp = 0;
	private nextTurboCoinZ = 0;
	private turboCoinLane: LaneIndex = 0;
	private fastFallArmed = false;

	private player: PlayerState;
	private activePowerUps: Map<PowerUpKind, ActivePowerUp> = new Map();
	private obstacles: ObstacleEntity[] = [];
	private coinEntities: CoinEntity[] = [];
	private powerUpEntities: PowerUpEntity[] = [];
	private inputBuffer: BufferedInput | null = null;
	private pendingEvents: SimulationEvent[] = [];

	public constructor(options: SimulationOptions = {}) {
		this.seed = options.seed ?? Date.now();
		this.personalBestDistance = Math.max(0, options.personalBestDistance ?? 0);
		this.upgradeLevels = sanitizeUpgrades(options.upgrades);
		this.upgradeMods = computeUpgradeModifiers(this.upgradeLevels);
		this.rng = new SeededRng(this.seed);
		this.player = this.createInitialPlayer();
		this.populatePreviewWorld();
	}

	private createInitialPlayer(): PlayerState {
		return {
			lane: 0,
			targetLane: 0,
			x: 0,
			y: 0,
			z: 0,
			vy: 0,
			lateralVelocity: 0,
			groundY: 0,
			grounded: true,
			duckTimer: 0,
			coyoteTimer: 0,
			invulnerableTimer: 0,
			jumpCount: 0,
			kickflipProgress: 0,
			squashAmount: 0,
			onRamp: false,
			onElevatedSurface: false,
			turboActive: false,
		};
	}

	private populatePreviewWorld(): void {
		this.obstacles = [];
		this.coinEntities = [];
		this.powerUpEntities = [];
		this.nextChunkZ = ROAD_CONFIG.initialSafeDistance;
		this.lastPatternId = null;
		this.chunksSincePowerUp = 0;
		this.ensureHorizonPopulated();
	}

	public setPersonalBestDistance(distanceMeters: number): void {
		this.personalBestDistance = Math.max(0, distanceMeters);
	}

	public setUpgrades(levels: Partial<UpgradeLevels>): void {
		this.upgradeLevels = sanitizeUpgrades(levels);
		this.upgradeMods = computeUpgradeModifiers(this.upgradeLevels);
	}

	public getUpgrades(): Readonly<UpgradeLevels> {
		return this.upgradeLevels;
	}

	public startRun(seed?: number): void {
		this.seed = seed ?? Date.now() ^ Math.floor(Math.random() * 0xffffffff);
		this.rng = new SeededRng(this.seed);
		this.nextEntityId = 1;
		this.mode = "playing";
		this.elapsedSeconds = 0;
		this.distanceMeters = 0;
		this.scoreAccumulator = 0;
		this.coins = 0;
		this.nearMisses = 0;
		this.speed = PHYSICS_CONFIG.baseSpeed;
		this.topSpeedKmh = this.speed * PHYSICS_CONFIG.speedToKmhFactor;
		this.shieldCharge = 0;
		this.coinStreak = 0;
		this.coinStreakResetTimer = 0;
		this.beatPersonalBest = false;
		this.currentBiomeId = "alpine_summit";
		this.currentDifficultyTier = 0;
		this.summary = null;
		this.fastFallArmed = false;
		this.inputBuffer = null;
		this.pendingEvents = [];
		this.activePowerUps.clear();
		this.player = this.createInitialPlayer();
		this.populatePreviewWorld();
	}

	public returnToMenu(): void {
		this.mode = "menu";
		this.summary = null;
		this.inputBuffer = null;
		this.activePowerUps.clear();
		this.player = this.createInitialPlayer();
		this.distanceMeters = 0;
		this.elapsedSeconds = 0;
		this.speed = PHYSICS_CONFIG.baseSpeed;
		this.populatePreviewWorld();
	}

	public togglePause(): GameMode {
		if (this.mode === "playing") {
			this.mode = "paused";
		} else if (this.mode === "paused") {
			this.mode = "playing";
		}
		return this.mode;
	}

	public setPaused(paused: boolean): void {
		if (paused && this.mode === "playing") {
			this.mode = "paused";
		} else if (!paused && this.mode === "paused") {
			this.mode = "playing";
		}
	}

	public queueAction(action: PlayerActionInput): void {
		if (this.mode !== "playing") {
			return;
		}
		if (this.tryExecuteAction(action)) {
			this.inputBuffer = null;
			return;
		}
		// Only buffer actions that can become valid shortly (e.g., jumping just before landing).
		if (action === "jump") {
			this.inputBuffer = {
				action,
				remaining:
					PHYSICS_CONFIG.inputBufferSeconds +
					this.upgradeMods.jumpForgivenessBonusSeconds,
			};
		}
	}

	private tryExecuteAction(action: PlayerActionInput): boolean {
		switch (action) {
			case "left":
				return this.switchLane(-1);
			case "right":
				return this.switchLane(1);
			case "jump":
				return this.tryJump();
			case "duck":
				return this.tryDuck();
			case "shield":
				return this.tryActivateManualShield();
		}
	}

	private switchLane(direction: -1 | 1): boolean {
		const nextLane = (this.player.targetLane + direction) as number;
		if (nextLane < -1 || nextLane > 1) {
			return false;
		}
		this.player.targetLane = nextLane as LaneIndex;
		this.pendingEvents.push({
			type: "lane_switch",
			direction,
			x: this.player.x,
			y: this.player.y,
		});
		return true;
	}

	private tryJump(): boolean {
		if (this.player.turboActive) {
			return true;
		}
		const canJump = this.player.grounded || this.player.coyoteTimer > 0;
		if (!canJump) {
			return false;
		}
		const hasSprings = this.activePowerUps.has("springs");
		this.player.vy = hasSprings
			? PHYSICS_CONFIG.springsJumpVelocity
			: PHYSICS_CONFIG.jumpVelocity;
		this.player.grounded = false;
		this.player.coyoteTimer = 0;
		this.player.duckTimer = 0;
		this.player.jumpCount += 1;
		this.player.kickflipProgress = 0.01;
		this.player.squashAmount = -0.28; // Vertical stretch on takeoff
		this.fastFallArmed = false;

		this.pendingEvents.push({
			type: "jump",
			superJump: hasSprings,
			x: this.player.x,
			y: this.player.y,
		});
		return true;
	}

	private tryDuck(): boolean {
		if (this.player.turboActive) {
			return true;
		}
		if (!this.player.grounded) {
			this.player.vy = Math.min(this.player.vy, PHYSICS_CONFIG.fastFallVelocity);
			this.fastFallArmed = true;
			this.pendingEvents.push({
				type: "duck",
				fastFall: true,
				x: this.player.x,
				y: this.player.y,
			});
			return true;
		}

		this.player.duckTimer = PHYSICS_CONFIG.duckDurationSeconds;
		this.player.squashAmount = 0.24;
		this.pendingEvents.push({
			type: "duck",
			fastFall: false,
			x: this.player.x,
			y: this.player.y,
		});
		return true;
	}

	private tryActivateManualShield(): boolean {
		if (this.shieldCharge < SCORING_CONFIG.maxShieldCharge) {
			return false;
		}
		this.shieldCharge = 0;
		this.activatePowerUp(
			"shield",
			SCORING_CONFIG.manualShieldDurationSeconds + this.upgradeMods.shieldDurationBonus,
			true,
		);
		return true;
	}

	public activatePowerUp(kind: PowerUpKind, customDuration?: number, manual = false): void {
		let duration = customDuration ?? POWERUP_DURATIONS[kind];
		if (customDuration === undefined) {
			if (kind === "magnet") {
				duration += this.upgradeMods.magnetDurationBonus;
			} else if (kind === "shield") {
				duration += this.upgradeMods.shieldDurationBonus;
			} else if (kind === "springs") {
				duration += this.upgradeMods.springsDurationBonus;
			} else if (kind === "turbo") {
				duration += this.upgradeMods.turboDurationBonus;
			}
		}
		this.activePowerUps.set(kind, {
			kind,
			remaining: duration,
			duration,
		});

		if (kind === "turbo") {
			this.player.turboActive = true;
			this.player.duckTimer = 0;
			this.player.grounded = false;
			this.nextTurboCoinZ = this.player.z + 10;
			this.turboCoinLane = this.player.targetLane;
		}

		if (kind === "shield") {
			this.pendingEvents.push({
				type: "shield_activate",
				manual,
				x: this.player.x,
				y: this.player.y,
			});
		}

		this.pendingEvents.push({
			type: "powerup",
			kind,
			x: this.player.x,
			y: this.player.y,
		});
	}

	public step(dt: number): SimulationEvent[] {
		const clampedDt = Math.max(0, Math.min(dt, PHYSICS_CONFIG.maxFrameDeltaSeconds));
		if (this.mode === "menu") {
			// Subtle idle downhill cruise in menu preview without scoring.
			this.player.z += PHYSICS_CONFIG.baseSpeed * 0.45 * clampedDt;
			this.distanceMeters = this.player.z;
			this.pruneBehind();
			this.ensureHorizonPopulated();
			return [];
		}

		if (this.mode !== "playing") {
			return [];
		}

		this.elapsedSeconds += clampedDt;

		this.updatePowerUpTimers(clampedDt);
		this.updateSpeed(clampedDt);
		this.updatePlayerMovement(clampedDt);
		this.processBufferedInput(clampedDt);

		if (this.player.turboActive) {
			this.spawnTurboSkyCoins();
		}

		this.updateCollectibles(clampedDt);
		this.checkCollisions();
		this.updateScoreAndMilestones(clampedDt);

		this.pruneBehind();
		this.ensureHorizonPopulated();

		const flushed = this.pendingEvents;
		this.pendingEvents = [];
		return flushed;
	}

	private updatePowerUpTimers(dt: number): void {
		for (const [kind, active] of this.activePowerUps.entries()) {
			active.remaining -= dt;
			if (active.remaining <= 0) {
				this.activePowerUps.delete(kind);
				if (kind === "turbo") {
					this.player.turboActive = false;
					this.player.vy = -4;
					this.player.invulnerableTimer = Math.max(
						this.player.invulnerableTimer,
						PHYSICS_CONFIG.turboDescendInvulnSeconds,
					);
				}
			}
		}

		if (this.player.invulnerableTimer > 0) {
			this.player.invulnerableTimer = Math.max(0, this.player.invulnerableTimer - dt);
		}

		if (this.coinStreakResetTimer > 0) {
			this.coinStreakResetTimer -= dt;
			if (this.coinStreakResetTimer <= 0) {
				this.coinStreak = 0;
			}
		}
	}

	private updateSpeed(dt: number): void {
		const baseTarget = computeTargetSpeed(this.distanceMeters);
		const target = this.player.turboActive
			? Math.min(
					PHYSICS_CONFIG.maxTurboSpeed,
					baseTarget * PHYSICS_CONFIG.turboSpeedMultiplier,
				)
			: Math.min(PHYSICS_CONFIG.maxSpeed, baseTarget);
		const rate = this.player.turboActive ? 6 : 3;
		this.speed += (target - this.speed) * (1 - Math.exp(-rate * dt));
		const currentKmh = this.speed * PHYSICS_CONFIG.speedToKmhFactor;
		if (currentKmh > this.topSpeedKmh) {
			this.topSpeedKmh = currentKmh;
		}
	}

	private updatePlayerMovement(dt: number): void {
		const prevX = this.player.x;
		const targetX = laneToX(this.player.targetLane);
		const blend = 1 - Math.exp(-PHYSICS_CONFIG.laneSwitchRate * dt);
		this.player.x += (targetX - this.player.x) * blend;
		if (Math.abs(targetX - this.player.x) < 0.015) {
			this.player.x = targetX;
			this.player.lane = this.player.targetLane;
		} else {
			this.player.lane = Math.round(this.player.x / ROAD_CONFIG.laneWidth) as LaneIndex;
		}
		this.player.lateralVelocity = dt > 0 ? (this.player.x - prevX) / dt : 0;

		// Forward motion
		this.player.z += this.speed * dt;
		this.distanceMeters = this.player.z;

		// Duck timer
		if (this.player.duckTimer > 0) {
			this.player.duckTimer = Math.max(0, this.player.duckTimer - dt);
		}

		// Squash & stretch recovery
		this.player.squashAmount *= Math.exp(-14 * dt);

		// Kickflip spin while airborne
		if (
			!this.player.grounded &&
			this.player.kickflipProgress > 0 &&
			this.player.kickflipProgress < 1
		) {
			this.player.kickflipProgress = Math.min(1, this.player.kickflipProgress + dt * 2.4);
		}

		// Vertical physics
		if (this.player.turboActive) {
			const climb = 1 - Math.exp(-PHYSICS_CONFIG.turboAscendRate * dt);
			this.player.y += (PHYSICS_CONFIG.turboAltitude - this.player.y) * climb;
			this.player.vy = 0;
			this.player.grounded = false;
			this.player.onRamp = false;
			this.player.onElevatedSurface = false;
			this.player.groundY = 0;
			return;
		}

		const surface = evaluateSupportSurface(this.player, this.obstacles);
		this.player.groundY = surface.groundY;
		this.player.onRamp = surface.onRamp;
		this.player.onElevatedSurface = surface.onElevatedSurface;

		const coyoteWindow =
			PHYSICS_CONFIG.coyoteTimeSeconds + this.upgradeMods.jumpForgivenessBonusSeconds;
		if (this.player.grounded) {
			if (this.player.y > surface.groundY + 0.25 && !surface.onRamp) {
				// Stepped off an elevated van roof
				this.player.grounded = false;
				this.player.coyoteTimer = coyoteWindow;
			} else {
				this.player.y = surface.groundY;
				this.player.vy = 0;
				this.player.coyoteTimer = coyoteWindow;
			}
		}

		if (!this.player.grounded) {
			if (this.player.coyoteTimer > 0) {
				this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
			}
			this.player.vy += PHYSICS_CONFIG.gravity * dt;
			this.player.y += this.player.vy * dt;

			if (this.player.y <= surface.groundY && this.player.vy <= 0) {
				const hardSlam = this.fastFallArmed || this.player.vy < -24;
				this.player.y = surface.groundY;
				this.player.vy = 0;
				this.player.grounded = true;
				this.player.kickflipProgress = 0;
				this.player.squashAmount = hardSlam ? 0.34 : 0.2;

				if (this.fastFallArmed) {
					this.player.duckTimer = PHYSICS_CONFIG.fastFallDuckDurationSeconds;
					this.fastFallArmed = false;
				}

				this.pendingEvents.push({
					type: "land",
					hardSlam,
					x: this.player.x,
					y: this.player.y,
				});
			}
		}
	}

	private processBufferedInput(dt: number): void {
		if (!this.inputBuffer) {
			return;
		}
		if (this.tryExecuteAction(this.inputBuffer.action)) {
			this.inputBuffer = null;
			return;
		}
		this.inputBuffer.remaining -= dt;
		if (this.inputBuffer.remaining <= 0) {
			this.inputBuffer = null;
		}
	}

	private spawnTurboSkyCoins(): void {
		while (this.nextTurboCoinZ < this.player.z + 55) {
			if (this.rng.chance(0.28)) {
				const shift = this.rng.pick([-1, 0, 1] as const);
				const candidate = this.turboCoinLane + shift;
				if (candidate >= -1 && candidate <= 1) {
					this.turboCoinLane = candidate as LaneIndex;
				}
			}
			this.coinEntities.push({
				id: this.nextEntityId++,
				lane: this.turboCoinLane,
				x: laneToX(this.turboCoinLane),
				y: PHYSICS_CONFIG.turboAltitude + 0.6,
				z: this.nextTurboCoinZ,
				collected: false,
				magnetized: false,
			});
			this.nextTurboCoinZ += 2.6;
		}
	}

	private updateCollectibles(dt: number): void {
		const hasMagnet = this.activePowerUps.has("magnet");
		const px = this.player.x;
		const py = this.player.y + 0.9;
		const pz = this.player.z;
		const multiplier = this.getCurrentMultiplier();

		const magnetPullRadius =
			SCORING_CONFIG.magnetPullRadius + this.upgradeMods.magnetRadiusBonus;

		for (const coin of this.coinEntities) {
			if (coin.collected) {
				continue;
			}

			const dx = px - coin.x;
			const dy = py - coin.y;
			const dz = pz - coin.z;
			const distSq = dx * dx + dy * dy + dz * dz;

			if (hasMagnet && distSq < magnetPullRadius * magnetPullRadius) {
				coin.magnetized = true;
			}

			if (coin.magnetized) {
				const dist = Math.max(0.001, Math.sqrt(distSq));
				const stepDist = Math.min(dist, SCORING_CONFIG.magnetPullSpeed * dt);
				coin.x += (dx / dist) * stepDist;
				coin.y += (dy / dist) * stepDist;
				coin.z += (dz / dist) * stepDist;
			}

			const newDx = px - coin.x;
			const newDy = py - coin.y;
			const newDz = pz - coin.z;
			const collectRadius = SCORING_CONFIG.coinCollectRadius;
			if (newDx * newDx + newDy * newDy + newDz * newDz <= collectRadius * collectRadius) {
				coin.collected = true;
				this.coins += 1;
				this.coinStreak += 1;
				this.coinStreakResetTimer = 1.1;
				const coinScore = Math.round(
					SCORING_CONFIG.pointsPerCoin * this.upgradeMods.coinScoreFactor * multiplier,
				);
				this.scoreAccumulator += coinScore;
				if (!this.activePowerUps.has("shield")) {
					this.shieldCharge = Math.min(
						SCORING_CONFIG.maxShieldCharge,
						this.shieldCharge +
							SCORING_CONFIG.coinShieldCharge * this.upgradeMods.shieldChargeFactor,
					);
				}
				this.pendingEvents.push({
					type: "coin",
					streak: this.coinStreak,
					x: coin.x,
					y: coin.y,
					value: coinScore,
				});
			}
		}

		for (const powerUp of this.powerUpEntities) {
			if (powerUp.collected) {
				continue;
			}
			const dx = px - powerUp.x;
			const dy = py - powerUp.y;
			const dz = pz - powerUp.z;
			const r = SCORING_CONFIG.powerUpCollectRadius;
			if (dx * dx + dy * dy + dz * dz <= r * r) {
				powerUp.collected = true;
				this.activatePowerUp(powerUp.kind);
			}
		}
	}

	private checkCollisions(): void {
		const outcome = evaluateObstacleCollisions(this.player, this.obstacles);
		const multiplier = this.getCurrentMultiplier();

		for (const nearMissObs of outcome.nearMissObstacles) {
			nearMissObs.nearMissAwarded = true;
			this.nearMisses += 1;
			const bonus = Math.round(SCORING_CONFIG.pointsPerNearMiss * multiplier);
			this.scoreAccumulator += bonus;
			if (!this.activePowerUps.has("shield")) {
				this.shieldCharge = Math.min(
					SCORING_CONFIG.maxShieldCharge,
					this.shieldCharge +
						SCORING_CONFIG.nearMissShieldCharge * this.upgradeMods.shieldChargeFactor,
				);
			}
			this.pendingEvents.push({
				type: "near_miss",
				bonus,
				x: this.player.x,
				y: this.player.y + 1.4,
			});
		}

		if (!outcome.hitObstacle) {
			return;
		}

		// Shield safety net absorbs 1 impact and clears immediate hazards ahead.
		if (this.activePowerUps.has("shield")) {
			this.activePowerUps.delete("shield");
			this.player.invulnerableTimer = PHYSICS_CONFIG.shieldBreakInvulnSeconds;
			const clearEnd = this.player.z + PHYSICS_CONFIG.shieldClearAheadDistance;
			for (const obs of this.obstacles) {
				if (obs.z >= this.player.z - 2 && obs.z <= clearEnd && obs.kind !== "ramp") {
					obs.cleared = true;
				}
			}
			this.pendingEvents.push({
				type: "shield_break",
				obstacleKind: outcome.hitObstacle.kind,
				x: this.player.x,
				y: this.player.y + 1,
			});
			return;
		}

		// Fatal wipeout!
		this.mode = "gameover";
		const biome = getBiomeForDistance(this.distanceMeters, this.seed);
		const finalDistance = Math.floor(this.distanceMeters);
		const isPersonalBest = finalDistance > this.personalBestDistance && finalDistance > 0;
		if (isPersonalBest) {
			this.personalBestDistance = finalDistance;
			this.beatPersonalBest = true;
		}

		this.summary = {
			distanceMeters: finalDistance,
			score: Math.floor(this.scoreAccumulator),
			coins: this.coins,
			nearMisses: this.nearMisses,
			topSpeedKmh: Math.round(this.topSpeedKmh),
			durationSeconds: Number(this.elapsedSeconds.toFixed(1)),
			biomeId: biome.id,
			biomeName: biome.name,
			crashCause: OBSTACLE_SPECS[outcome.hitObstacle.kind].label,
			isPersonalBest,
		};

		this.pendingEvents.push({
			type: "crash",
			obstacleKind: outcome.hitObstacle.kind,
			x: this.player.x,
			y: this.player.y + 1,
		});
	}

	private updateScoreAndMilestones(dt: number): void {
		if (this.mode !== "playing") {
			return;
		}
		const multiplier = this.getCurrentMultiplier();
		this.scoreAccumulator += this.speed * dt * SCORING_CONFIG.pointsPerMeter * multiplier;

		if (
			!this.beatPersonalBest &&
			this.personalBestDistance > 25 &&
			this.distanceMeters >= this.personalBestDistance
		) {
			this.beatPersonalBest = true;
			this.pendingEvents.push({
				type: "new_best",
				distanceMeters: Math.floor(this.distanceMeters),
			});
		}

		const biome = getBiomeForDistance(this.distanceMeters, this.seed);
		if (biome.id !== this.currentBiomeId) {
			this.currentBiomeId = biome.id;
			this.pendingEvents.push({
				type: "biome_enter",
				biomeId: biome.id,
				biomeName: biome.name,
			});
		}

		const milestone = getDifficultyMilestone(this.distanceMeters);
		if (milestone.tier > this.currentDifficultyTier) {
			this.currentDifficultyTier = milestone.tier;
			this.pendingEvents.push({
				type: "difficulty_milestone",
				tier: milestone.tier,
				label: milestone.label,
				distanceMeters: Math.floor(this.distanceMeters),
			});
		}
	}

	private pruneBehind(): void {
		const cutoffZ = this.player.z - ROAD_CONFIG.despawnBehind;
		this.obstacles = this.obstacles.filter(
			(obs) => obs.z + obs.length * 0.5 >= cutoffZ && !obs.cleared,
		);
		this.coinEntities = this.coinEntities.filter(
			(coin) => !coin.collected && coin.z >= cutoffZ,
		);
		this.powerUpEntities = this.powerUpEntities.filter(
			(powerUp) => !powerUp.collected && powerUp.z >= cutoffZ,
		);
	}

	private ensureHorizonPopulated(): void {
		const targetZ = this.player.z + ROAD_CONFIG.spawnHorizon;
		while (this.nextChunkZ < targetZ) {
			this.spawnNextChunk();
		}
	}

	private spawnNextChunk(): void {
		const tier = computeDifficultyTier(this.nextChunkZ);
		const template = selectPatternForTier(tier, this.rng, this.lastPatternId);
		const mirror = template.mirrorable && this.rng.chance(0.5);
		const chunkStart = this.nextChunkZ;

		for (const obsSpec of template.obstacles) {
			const lane = mirrorLane(obsSpec.lane, mirror);
			const spec = OBSTACLE_SPECS[obsSpec.kind];
			this.obstacles.push({
				id: this.nextEntityId++,
				kind: obsSpec.kind,
				lane,
				x: laneToX(lane),
				z: chunkStart + obsSpec.zOffset,
				width: spec.width,
				height: spec.height,
				bottomY: spec.bottomY,
				length: spec.length,
				colorVariant: this.rng.int(0, 3),
				nearMissAwarded: false,
				cleared: false,
			});
		}

		for (const coinSpec of template.coins) {
			const lane = mirrorLane(coinSpec.lane, mirror);
			this.coinEntities.push({
				id: this.nextEntityId++,
				lane,
				x: laneToX(lane),
				y: coinSpec.y,
				z: chunkStart + coinSpec.zOffset,
				collected: false,
				magnetized: false,
			});
		}

		this.chunksSincePowerUp += 1;
		if (template.powerUpSlot && this.chunksSincePowerUp >= 2 && this.rng.chance(0.55)) {
			const lane = mirrorLane(template.powerUpSlot.lane, mirror);
			const kind = this.rng.pick(ALL_POWERUP_KINDS);
			this.powerUpEntities.push({
				id: this.nextEntityId++,
				kind,
				lane,
				x: laneToX(lane),
				y: template.powerUpSlot.y,
				z: chunkStart + template.powerUpSlot.zOffset,
				collected: false,
			});
			this.chunksSincePowerUp = 0;
		}

		this.lastPatternId = template.id;
		// Gradual breathing gap between chunks: generous early on, tightening at km milestones.
		const breathingGap = computeChunkBreathingGap(chunkStart);
		this.nextChunkZ = chunkStart + template.length + breathingGap;
	}

	public getCurrentMultiplier(): number {
		const tierBonus = computeDifficultyTier(this.distanceMeters) * 0.25;
		const base = 1 + tierBonus + this.upgradeMods.baseMultiplierBonus;
		return this.activePowerUps.has("multiplier") ? base * 2 : base;
	}

	public getSnapshot(): SimulationSnapshot {
		const biome = getBiomeForDistance(this.distanceMeters, this.seed);
		const slopeSin = Math.sin((ROAD_CONFIG.slopeDegrees * Math.PI) / 180);
		const elevationDrop = this.distanceMeters * slopeSin;
		const elevationMeters = Math.max(
			0,
			Math.round(SCORING_CONFIG.startingElevationMeters - elevationDrop),
		);

		return {
			mode: this.mode,
			seed: this.seed,
			elapsedSeconds: this.elapsedSeconds,
			distanceMeters: Math.floor(this.distanceMeters),
			elevationMeters,
			score: Math.floor(this.scoreAccumulator),
			coins: this.coins,
			nearMisses: this.nearMisses,
			speed: this.speed,
			speedKmh: Math.round(this.speed * PHYSICS_CONFIG.speedToKmhFactor),
			topSpeedKmh: Math.round(this.topSpeedKmh),
			multiplier: Number(this.getCurrentMultiplier().toFixed(2)),
			shieldCharge: Math.round(this.shieldCharge),
			personalBestDistance: this.personalBestDistance,
			beatPersonalBest: this.beatPersonalBest,
			difficultyTier: computeDifficultyTier(this.distanceMeters),
			biome,
			player: { ...this.player },
			activePowerUps: Array.from(this.activePowerUps.values()).map((item) => ({ ...item })),
			obstacles: this.obstacles,
			coinEntities: this.coinEntities,
			powerUpEntities: this.powerUpEntities,
			summary: this.summary ? { ...this.summary } : null,
		};
	}
}
