import type { BiomeId } from "../config/biomes.ts";
import {
	createDefaultUpgrades,
	getUpgradeCost,
	sanitizeUpgrades,
	type UpgradeId,
	type UpgradeLevels,
} from "../config/upgrades.ts";
import type { RunSummary } from "../simulation/types.ts";

export const STORAGE_KEY = "skatyng.profile.v1";
export const MAX_HISTORY_RUNS = 50;

export interface RunHistoryRecord {
	id: string;
	timestamp: string;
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

export interface CareerStats {
	totalRuns: number;
	bestDistanceMeters: number;
	bestScore: number;
	totalDistanceMeters: number;
	totalCoins: number;
	totalNearMisses: number;
}

export type GraphicsPreset = "low" | "medium" | "high" | "ultra";

export interface PlayerSettings {
	sfxEnabled: boolean;
	musicEnabled: boolean;
	cameraShakeEnabled: boolean;
	highQuality: boolean;
	graphicsPreset: GraphicsPreset;
	shadowsEnabled: boolean;
	bloomEnabled: boolean;
	windEnabled: boolean;
	weatherEffectsEnabled: boolean;
	targetFps: 60 | 120 | 0;
	showFpsCounter: boolean;
	watchBotEnabled: boolean;
}

export interface PlayerProfile {
	version: 1;
	stats: CareerStats;
	settings: PlayerSettings;
	coinBank: number;
	upgrades: UpgradeLevels;
	runs: RunHistoryRecord[];
}

export interface StorageLike {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

export function createDefaultProfile(): PlayerProfile {
	return {
		version: 1,
		stats: {
			totalRuns: 0,
			bestDistanceMeters: 0,
			bestScore: 0,
			totalDistanceMeters: 0,
			totalCoins: 0,
			totalNearMisses: 0,
		},
		settings: {
			sfxEnabled: false,
			musicEnabled: false,
			cameraShakeEnabled: true,
			highQuality: true,
			graphicsPreset: "high",
			shadowsEnabled: true,
			bloomEnabled: true,
			windEnabled: true,
			weatherEffectsEnabled: true,
			targetFps: 60,
			showFpsCounter: true,
			watchBotEnabled: false,
		},
		coinBank: 0,
		upgrades: createDefaultUpgrades(),
		runs: [],
	};
}

function isValidRecord(value: unknown): value is RunHistoryRecord {
	if (!value || typeof value !== "object") {
		return false;
	}
	const obj = value as Record<string, unknown>;
	return (
		typeof obj["id"] === "string" &&
		typeof obj["timestamp"] === "string" &&
		typeof obj["distanceMeters"] === "number" &&
		typeof obj["score"] === "number" &&
		typeof obj["coins"] === "number"
	);
}

export class HistoryStore {
	private storage: StorageLike | null;
	private profile: PlayerProfile;

	public constructor(storage?: StorageLike | null) {
		if (storage !== undefined) {
			this.storage = storage;
		} else if (typeof globalThis.localStorage !== "undefined") {
			this.storage = globalThis.localStorage;
		} else {
			this.storage = null;
		}
		this.profile = this.load();
	}

	private load(): PlayerProfile {
		const fallback = createDefaultProfile();
		if (!this.storage) {
			return fallback;
		}

		try {
			const raw = this.storage.getItem(STORAGE_KEY);
			if (!raw) {
				return fallback;
			}
			const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
			if (parsed.version !== 1) {
				return fallback;
			}
			const runs = Array.isArray(parsed.runs)
				? parsed.runs.filter(isValidRecord).slice(0, MAX_HISTORY_RUNS)
				: [];
			return {
				version: 1,
				stats: {
					totalRuns: Number(parsed.stats?.totalRuns ?? 0) || 0,
					bestDistanceMeters: Number(parsed.stats?.bestDistanceMeters ?? 0) || 0,
					bestScore: Number(parsed.stats?.bestScore ?? 0) || 0,
					totalDistanceMeters: Number(parsed.stats?.totalDistanceMeters ?? 0) || 0,
					totalCoins: Number(parsed.stats?.totalCoins ?? 0) || 0,
					totalNearMisses: Number(parsed.stats?.totalNearMisses ?? 0) || 0,
				},
				settings: {
					sfxEnabled: parsed.settings?.sfxEnabled ?? false,
					musicEnabled: parsed.settings?.musicEnabled ?? false,
					cameraShakeEnabled: parsed.settings?.cameraShakeEnabled ?? true,
					highQuality: parsed.settings?.highQuality ?? true,
					graphicsPreset: parsed.settings?.graphicsPreset ?? "high",
					shadowsEnabled: parsed.settings?.shadowsEnabled ?? true,
					bloomEnabled: parsed.settings?.bloomEnabled ?? true,
					windEnabled: parsed.settings?.windEnabled ?? true,
					weatherEffectsEnabled: parsed.settings?.weatherEffectsEnabled ?? true,
					targetFps: parsed.settings?.targetFps ?? 60,
					showFpsCounter: parsed.settings?.showFpsCounter ?? true,
					watchBotEnabled: parsed.settings?.watchBotEnabled ?? false,
				},
				coinBank: Math.max(
					0,
					Math.floor(Number(parsed.coinBank ?? parsed.stats?.totalCoins ?? 0) || 0),
				),
				upgrades: sanitizeUpgrades(parsed.upgrades),
				runs,
			};
		} catch {
			return fallback;
		}
	}

	private save(): void {
		if (!this.storage) {
			return;
		}
		try {
			this.storage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
		} catch {
			// Ignore quota/private-mode write errors safely.
		}
	}

	public getProfile(): Readonly<PlayerProfile> {
		return this.profile;
	}

	public getBestDistance(): number {
		return this.profile.stats.bestDistanceMeters;
	}

	public getSettings(): Readonly<PlayerSettings> {
		return this.profile.settings;
	}

	public getUpgrades(): Readonly<UpgradeLevels> {
		return this.profile.upgrades;
	}

	public getCoinBank(): number {
		return this.profile.coinBank;
	}

	public purchaseUpgrade(id: UpgradeId): { ok: boolean; newLevel: number; coinBank: number } {
		const currentLevel = this.profile.upgrades[id];
		const cost = getUpgradeCost(id, currentLevel);
		if (cost === null || this.profile.coinBank < cost) {
			return {
				ok: false,
				newLevel: currentLevel,
				coinBank: this.profile.coinBank,
			};
		}
		const nextUpgrades: UpgradeLevels = {
			...this.profile.upgrades,
			[id]: currentLevel + 1,
		};
		this.profile = {
			...this.profile,
			coinBank: this.profile.coinBank - cost,
			upgrades: nextUpgrades,
		};
		this.save();
		return {
			ok: true,
			newLevel: nextUpgrades[id],
			coinBank: this.profile.coinBank,
		};
	}

	public updateSettings(patch: Partial<PlayerSettings>): PlayerSettings {
		this.profile = {
			...this.profile,
			settings: {
				...this.profile.settings,
				...patch,
			},
		};
		this.save();
		return { ...this.profile.settings };
	}

	public recordRun(summary: RunSummary, now: Date = new Date()): RunHistoryRecord {
		const isNewBest = summary.distanceMeters > this.profile.stats.bestDistanceMeters;
		const record: RunHistoryRecord = {
			id: `run_${now.getTime()}_${Math.floor(Math.random() * 10000)}`,
			timestamp: now.toISOString(),
			distanceMeters: summary.distanceMeters,
			score: summary.score,
			coins: summary.coins,
			nearMisses: summary.nearMisses,
			topSpeedKmh: summary.topSpeedKmh,
			durationSeconds: summary.durationSeconds,
			biomeId: summary.biomeId,
			biomeName: summary.biomeName,
			crashCause: summary.crashCause,
			isPersonalBest: isNewBest || summary.isPersonalBest,
		};

		const nextStats: CareerStats = {
			totalRuns: this.profile.stats.totalRuns + 1,
			bestDistanceMeters: Math.max(
				this.profile.stats.bestDistanceMeters,
				summary.distanceMeters,
			),
			bestScore: Math.max(this.profile.stats.bestScore, summary.score),
			totalDistanceMeters: this.profile.stats.totalDistanceMeters + summary.distanceMeters,
			totalCoins: this.profile.stats.totalCoins + summary.coins,
			totalNearMisses: this.profile.stats.totalNearMisses + summary.nearMisses,
		};

		this.profile = {
			...this.profile,
			stats: nextStats,
			coinBank: this.profile.coinBank + summary.coins,
			runs: [record, ...this.profile.runs].slice(0, MAX_HISTORY_RUNS),
		};
		this.save();
		return record;
	}

	public clearHistory(): void {
		const settings = { ...this.profile.settings };
		this.profile = {
			...createDefaultProfile(),
			settings,
		};
		this.save();
	}
}
