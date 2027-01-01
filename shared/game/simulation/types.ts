import type { BiomeDefinition, BiomeId } from "../config/biomes.ts";
import type { LaneIndex } from "../config/constants.ts";

export type GameMode = "menu" | "playing" | "paused" | "gameover";

export type ObstacleKind = "barrier_low" | "overhead_sign" | "van" | "ramp" | "boulder";

export type PowerUpKind = "magnet" | "multiplier" | "springs" | "shield" | "turbo";

export type PlayerActionInput = "left" | "right" | "jump" | "duck" | "shield";

export interface ObstacleEntity {
	id: number;
	kind: ObstacleKind;
	lane: LaneIndex;
	x: number;
	z: number;
	width: number;
	height: number;
	bottomY: number;
	length: number;
	colorVariant: number;
	nearMissAwarded: boolean;
	cleared: boolean;
}

export interface CoinEntity {
	id: number;
	lane: LaneIndex;
	x: number;
	y: number;
	z: number;
	collected: boolean;
	magnetized: boolean;
}

export interface PowerUpEntity {
	id: number;
	kind: PowerUpKind;
	lane: LaneIndex;
	x: number;
	y: number;
	z: number;
	collected: boolean;
}

export interface ActivePowerUp {
	kind: PowerUpKind;
	remaining: number;
	duration: number;
}

export interface PlayerState {
	lane: LaneIndex;
	targetLane: LaneIndex;
	x: number;
	y: number;
	z: number;
	vy: number;
	lateralVelocity: number;
	groundY: number;
	grounded: boolean;
	duckTimer: number;
	coyoteTimer: number;
	invulnerableTimer: number;
	jumpCount: number;
	kickflipProgress: number;
	squashAmount: number;
	onRamp: boolean;
	onElevatedSurface: boolean;
	turboActive: boolean;
}

export type SimulationEvent =
	| { type: "lane_switch"; direction: -1 | 1; x: number; y: number }
	| { type: "jump"; superJump: boolean; x: number; y: number }
	| { type: "land"; hardSlam: boolean; x: number; y: number }
	| { type: "duck"; fastFall: boolean; x: number; y: number }
	| { type: "coin"; streak: number; x: number; y: number; value: number }
	| { type: "powerup"; kind: PowerUpKind; x: number; y: number }
	| { type: "shield_activate"; manual: boolean; x: number; y: number }
	| { type: "shield_break"; obstacleKind: ObstacleKind; x: number; y: number }
	| { type: "near_miss"; bonus: number; x: number; y: number }
	| { type: "new_best"; distanceMeters: number }
	| { type: "biome_enter"; biomeId: BiomeId; biomeName: string }
	| { type: "difficulty_milestone"; tier: number; label: string; distanceMeters: number }
	| { type: "crash"; obstacleKind: ObstacleKind; x: number; y: number };

export interface RunSummary {
	distanceMeters: number;
	score: number;
	coins: number;
	nearMisses: number;
	topSpeedKmh: number;
	durationSeconds: number;
	biomeId: BiomeId;
	biomeName: string;
	crashCause: string;
	isPersonalBest: boolean;
}

export interface SimulationSnapshot {
	mode: GameMode;
	seed: number;
	elapsedSeconds: number;
	distanceMeters: number;
	elevationMeters: number;
	score: number;
	coins: number;
	nearMisses: number;
	speed: number;
	speedKmh: number;
	topSpeedKmh: number;
	multiplier: number;
	shieldCharge: number;
	personalBestDistance: number;
	beatPersonalBest: boolean;
	difficultyTier: number;
	biome: BiomeDefinition;
	player: Readonly<PlayerState>;
	activePowerUps: readonly ActivePowerUp[];
	obstacles: readonly ObstacleEntity[];
	coinEntities: readonly CoinEntity[];
	powerUpEntities: readonly PowerUpEntity[];
	summary: RunSummary | null;
}
