import { describe, expect, test } from "bun:test";
import { runPlaytestBatch, runRogueliteCareerSimulation } from "../shared/game/bot/playtest-bot.ts";
import {
	ROAD_CONFIG,
	SCORING_CONFIG,
	computeChunkBreathingGap,
	computeTargetSpeed,
} from "../shared/game/config/constants.ts";
import { getMountainCurvature, sampleRoadCurve } from "../shared/game/render/road-curve.ts";
import {
	UPGRADE_DEFINITIONS,
	computeUpgradeModifiers,
	createDefaultUpgrades,
	getUpgradeCost,
} from "../shared/game/config/upgrades.ts";
import { SkatyngSimulation } from "../shared/game/simulation/engine.ts";
import { HistoryStore, type StorageLike } from "../shared/game/storage/history-store.ts";

class MemoryStorage implements StorageLike {
	private map = new Map<string, string>();
	public getItem(key: string): string | null {
		return this.map.get(key) ?? null;
	}
	public setItem(key: string, value: string): void {
		this.map.set(key, value);
	}
}

describe("Gradual difficulty ramp & roguelite upgrades", () => {
	test("breathing gap tightens monotonically while speed rises monotonically across km milestones", () => {
		const g0 = computeChunkBreathingGap(0);
		const g500 = computeChunkBreathingGap(500);
		const g1000 = computeChunkBreathingGap(1000);
		const g3500 = computeChunkBreathingGap(3500);

		expect(g0).toBe(24);
		expect(g500).toBeLessThan(g0);
		expect(g1000).toBeLessThan(g500);
		expect(g3500).toBeLessThan(g1000);
		expect(g3500).toBeGreaterThanOrEqual(4.5);

		expect(computeTargetSpeed(0)).toBe(16);
		expect(computeTargetSpeed(1000)).toBeGreaterThan(computeTargetSpeed(350));
		expect(computeTargetSpeed(3500)).toBeGreaterThan(computeTargetSpeed(1000));
	});

	test("HistoryStore banks coins from runs and purchases roguelite upgrades cleanly", () => {
		const storage = new MemoryStorage();
		const store = new HistoryStore(storage);

		store.recordRun({
			distanceMeters: 600,
			score: 2400,
			coins: 120,
			nearMisses: 3,
			topSpeedKmh: 62,
			durationSeconds: 32,
			biomeId: "pine_ridge",
			biomeName: "Pine Ridge",
			crashCause: "Mountain Van",
			isPersonalBest: true,
		});

		expect(store.getCoinBank()).toBe(120);
		const cost = getUpgradeCost("magnet", 0)!;
		const res = store.purchaseUpgrade("magnet");
		expect(res.ok).toBe(true);
		expect(res.newLevel).toBe(1);
		expect(res.coinBank).toBe(120 - cost);

		const reloaded = new HistoryStore(storage);
		expect(reloaded.getUpgrades().magnet).toBe(1);
		expect(reloaded.getCoinBank()).toBe(120 - cost);
	});

	test("roguelite upgrades increase multiplier and power-up duration in simulation", () => {
		const baseSim = new SkatyngSimulation({ seed: 42, upgrades: createDefaultUpgrades() });
		const upgradedSim = new SkatyngSimulation({
			seed: 42,
			upgrades: { magnet: 5, multiplier: 5, shield: 5, springs: 5, turbo: 5 },
		});

		baseSim.startRun(42);
		upgradedSim.startRun(42);

		expect(upgradedSim.getSnapshot().multiplier).toBeGreaterThan(
			baseSim.getSnapshot().multiplier,
		);

		baseSim.activatePowerUp("magnet");
		upgradedSim.activatePowerUp("magnet");
		const baseDur = baseSim.getSnapshot().activePowerUps[0]!.duration;
		const upgDur = upgradedSim.getSnapshot().activePowerUps[0]!.duration;
		expect(upgDur).toBeGreaterThan(baseDur);
		expect(UPGRADE_DEFINITIONS.length).toBe(5);
		expect(computeUpgradeModifiers(upgradedSim.getUpgrades()).baseMultiplierBonus).toBe(1.0);
	});
});

describe("Automated AI Playtest Bot verification", () => {
	test("intermediate bot plays 60 runs cleanly and triggers perks, milestones, and audio events", () => {
		const report = runPlaytestBatch({
			profile: "intermediate",
			runCount: 60,
			baseSeed: 12345,
		});

		expect(report.runCount).toBe(60);
		expect(report.distance.mean).toBeGreaterThan(250);
		expect(report.audioEventCounts.lane_switch).toBeGreaterThan(0);
		expect(report.audioEventCounts.coin).toBeGreaterThan(0);
		expect(report.audioEventCounts.powerup).toBeGreaterThan(0);
		expect(report.audioEventCounts.difficulty_milestone).toBeGreaterThan(0);
		expect(report.audioEventCounts.crash).toBeGreaterThan(0);
	});

	test("roguelite career simulation earns coins and buys upgrades across sequential runs", () => {
		const career = runRogueliteCareerSimulation(25, "intermediate", 55000);
		expect(career.runsSimulated).toBe(25);
		expect(career.totalUpgradesPurchased).toBeGreaterThan(0);
		expect(career.bestDistanceMeters).toBeGreaterThan(300);
	});

	test("Everest 8,849m elevation, 30-degree slope, winding mountain curves, and watchBotEnabled setting work cleanly", () => {
		expect(ROAD_CONFIG.slopeDegrees).toBe(30);
		expect(SCORING_CONFIG.startingElevationMeters).toBe(8849);

		const sim = new SkatyngSimulation({ seed: 777 });
		sim.startRun(777);
		expect(sim.getSnapshot().elevationMeters).toBe(8849);

		// Winding mountain curve produces smooth non-zero bends ahead of the skater
		const curv = getMountainCurvature(250);
		const sample = sampleRoadCurve(-40, curv);
		expect(Math.abs(sample.offsetX)).toBeGreaterThan(0);
		expect(sample.yaw).not.toBe(0);
		expect(sampleRoadCurve(0, curv)).toEqual({ offsetX: 0, yaw: 0 });

		const storage = new MemoryStorage();
		const store = new HistoryStore(storage);
		expect(store.getSettings().watchBotEnabled).toBe(false);
		store.updateSettings({ watchBotEnabled: true });
		expect(new HistoryStore(storage).getSettings().watchBotEnabled).toBe(true);
	});
});
