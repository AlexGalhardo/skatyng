import { describe, expect, test } from "bun:test";
import type { RunSummary } from "../shared/game/simulation/types.ts";
import {
	HistoryStore,
	MAX_HISTORY_RUNS,
	STORAGE_KEY,
	type StorageLike,
} from "../shared/game/storage/history-store.ts";

class MemoryStorage implements StorageLike {
	private map = new Map<string, string>();

	public getItem(key: string): string | null {
		return this.map.get(key) ?? null;
	}

	public setItem(key: string, value: string): void {
		this.map.set(key, value);
	}
}

function makeSummary(distanceMeters: number, score: number, coins: number): RunSummary {
	return {
		distanceMeters,
		score,
		coins,
		nearMisses: 2,
		topSpeedKmh: 76,
		durationSeconds: 34.5,
		biomeId: "pine_ridge",
		biomeName: "Pine Ridge",
		crashCause: "Mountain Van",
		isPersonalBest: false,
	};
}

describe("HistoryStore persistence & stats", () => {
	test("records runs, updates career totals, and reloads from storage", () => {
		const storage = new MemoryStorage();
		const store = new HistoryStore(storage);

		expect(store.getBestDistance()).toBe(0);
		expect(store.getProfile().runs.length).toBe(0);

		const first = store.recordRun(makeSummary(420, 1200, 35), new Date("2026-12-30T10:00:00Z"));
		expect(first.isPersonalBest).toBe(true);
		expect(store.getBestDistance()).toBe(420);

		const second = store.recordRun(makeSummary(310, 900, 20), new Date("2026-12-30T10:05:00Z"));
		expect(second.isPersonalBest).toBe(false);

		const third = store.recordRun(makeSummary(890, 3400, 72), new Date("2026-12-30T10:12:00Z"));
		expect(third.isPersonalBest).toBe(true);

		const reloaded = new HistoryStore(storage);
		const profile = reloaded.getProfile();
		expect(profile.stats.totalRuns).toBe(3);
		expect(profile.stats.bestDistanceMeters).toBe(890);
		expect(profile.stats.bestScore).toBe(3400);
		expect(profile.stats.totalDistanceMeters).toBe(420 + 310 + 890);
		expect(profile.stats.totalCoins).toBe(35 + 20 + 72);
		expect(profile.runs[0]?.distanceMeters).toBe(890);
	});

	test("caps stored run history at MAX_HISTORY_RUNS", () => {
		const storage = new MemoryStorage();
		const store = new HistoryStore(storage);
		for (let i = 1; i <= MAX_HISTORY_RUNS + 15; i += 1) {
			store.recordRun(makeSummary(i * 10, i * 25, i), new Date(1700000000000 + i * 1000));
		}
		expect(store.getProfile().runs.length).toBe(MAX_HISTORY_RUNS);
		expect(store.getProfile().stats.totalRuns).toBe(MAX_HISTORY_RUNS + 15);
	});

	test("recovers gracefully from corrupted JSON in storage", () => {
		const storage = new MemoryStorage();
		storage.setItem(STORAGE_KEY, "{not valid json!!!");
		const store = new HistoryStore(storage);
		expect(store.getBestDistance()).toBe(0);
		expect(store.getProfile().runs).toEqual([]);
	});

	test("persists settings updates and keeps settings when clearing run history", () => {
		const storage = new MemoryStorage();
		const store = new HistoryStore(storage);
		store.updateSettings({ musicEnabled: false, cameraShakeEnabled: false });
		store.recordRun(makeSummary(500, 1500, 40));
		store.clearHistory();

		const reloaded = new HistoryStore(storage);
		expect(reloaded.getProfile().runs.length).toBe(0);
		expect(reloaded.getProfile().stats.totalRuns).toBe(0);
		expect(reloaded.getSettings().musicEnabled).toBe(false);
		expect(reloaded.getSettings().cameraShakeEnabled).toBe(false);
	});
});
