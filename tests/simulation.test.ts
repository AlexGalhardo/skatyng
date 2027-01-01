import { describe, expect, test } from "bun:test";
import { getBiomeBlend, getBiomeForDistance } from "../shared/game/config/biomes.ts";
import {
	PHYSICS_CONFIG,
	ROAD_CONFIG,
	computeDifficultyTier,
	computeTargetSpeed,
	laneToX,
} from "../shared/game/config/constants.ts";
import { SkatyngSimulation } from "../shared/game/simulation/engine.ts";
import type { SimulationEvent } from "../shared/game/simulation/types.ts";

function stepSeconds(sim: SkatyngSimulation, seconds: number): SimulationEvent[] {
	const events: SimulationEvent[] = [];
	const steps = Math.round(seconds / PHYSICS_CONFIG.fixedStepSeconds);
	for (let i = 0; i < steps; i += 1) {
		events.push(...sim.step(PHYSICS_CONFIG.fixedStepSeconds));
	}
	return events;
}

describe("SkatyngSimulation core mechanics", () => {
	test("starts in menu mode and enters playing mode on startRun", () => {
		const sim = new SkatyngSimulation({ seed: 1001 });
		expect(sim.getSnapshot().mode).toBe("menu");

		sim.startRun(1001);
		const snap = sim.getSnapshot();
		expect(snap.mode).toBe("playing");
		expect(snap.distanceMeters).toBe(0);
		expect(snap.player.targetLane).toBe(0);
		expect(snap.player.grounded).toBe(true);
	});

	test("switches lanes cleanly within [-1, 0, +1] bounds", () => {
		const sim = new SkatyngSimulation({ seed: 2026 });
		sim.startRun(2026);

		sim.queueAction("left");
		stepSeconds(sim, 0.25);
		expect(sim.getSnapshot().player.targetLane).toBe(-1);
		expect(Math.abs(sim.getSnapshot().player.x - laneToX(-1))).toBeLessThan(0.1);

		// Attempting to go further left stays clamped at -1
		sim.queueAction("left");
		expect(sim.getSnapshot().player.targetLane).toBe(-1);

		sim.queueAction("right");
		sim.queueAction("right");
		stepSeconds(sim, 0.35);
		expect(sim.getSnapshot().player.targetLane).toBe(1);
		expect(Math.abs(sim.getSnapshot().player.x - laneToX(1))).toBeLessThan(0.1);
	});

	test("jumps, clears low barrier height, and performs air fast-fall into tuck", () => {
		const sim = new SkatyngSimulation({ seed: 4242 });
		sim.startRun(4242);

		sim.queueAction("jump");
		let maxY = 0;
		for (let i = 0; i < 30; i += 1) {
			sim.step(PHYSICS_CONFIG.fixedStepSeconds);
			maxY = Math.max(maxY, sim.getSnapshot().player.y);
		}
		expect(maxY).toBeGreaterThan(1.8);
		expect(maxY).toBeLessThan(2.35); // Cannot carelessly clear tall vans without Air Springs

		// Trigger fast-fall mid-air
		sim.queueAction("duck");
		expect(sim.getSnapshot().player.vy).toBeLessThanOrEqual(PHYSICS_CONFIG.fastFallVelocity);

		stepSeconds(sim, 0.3);
		const landed = sim.getSnapshot();
		expect(landed.player.grounded).toBe(true);
		expect(landed.player.duckTimer).toBeGreaterThan(0);
	});

	test("Air Springs power-up boosts jump height above van roofs", () => {
		const sim = new SkatyngSimulation({ seed: 7777 });
		sim.startRun(7777);
		sim.activatePowerUp("springs");

		sim.queueAction("jump");
		let maxY = 0;
		for (let i = 0; i < 40; i += 1) {
			sim.step(PHYSICS_CONFIG.fixedStepSeconds);
			maxY = Math.max(maxY, sim.getSnapshot().player.y);
		}
		expect(maxY).toBeGreaterThan(3.5);
	});

	test("Turbo Glide elevates player above obstacles and spawns sky coins", () => {
		const sim = new SkatyngSimulation({ seed: 9001 });
		sim.startRun(9001);
		sim.activatePowerUp("turbo", 2);

		stepSeconds(sim, 1.0);
		const snap = sim.getSnapshot();
		expect(snap.mode).toBe("playing");
		expect(snap.player.turboActive).toBe(true);
		expect(snap.player.y).toBeGreaterThan(4.5);
		expect(snap.speed).toBeGreaterThan(PHYSICS_CONFIG.baseSpeed * 1.25);

		// Wait for turbo to expire and confirm post-turbo descent invulnerability activates
		stepSeconds(sim, 1.15);
		const after = sim.getSnapshot();
		expect(after.player.turboActive).toBe(false);
		expect(after.player.invulnerableTimer).toBeGreaterThan(0.5);
	});

	test("Crash Shield absorbs a fatal collision and keeps the run alive", () => {
		const sim = new SkatyngSimulation({ seed: 5555 });
		sim.startRun(5555);
		sim.activatePowerUp("shield", 30);

		let shieldBroke = false;
		for (let i = 0; i < 600; i += 1) {
			const events = sim.step(PHYSICS_CONFIG.fixedStepSeconds);
			if (events.some((event) => event.type === "shield_break")) {
				shieldBroke = true;
				break;
			}
		}

		expect(shieldBroke).toBe(true);
		expect(sim.getSnapshot().mode).toBe("playing");
		expect(sim.getSnapshot().player.invulnerableTimer).toBeGreaterThan(0);
	});

	test("speed curve and difficulty tiers progress monotonically with distance", () => {
		const s0 = computeTargetSpeed(0);
		const s500 = computeTargetSpeed(500);
		const s2000 = computeTargetSpeed(2000);
		const s10000 = computeTargetSpeed(10000);

		expect(s0).toBe(PHYSICS_CONFIG.baseSpeed);
		expect(s500).toBeGreaterThan(s0);
		expect(s2000).toBeGreaterThan(s500);
		expect(s10000).toBeLessThanOrEqual(PHYSICS_CONFIG.maxSpeed);
		expect(PHYSICS_CONFIG.maxSpeed * PHYSICS_CONFIG.speedToKmhFactor).toBe(100);
		expect(PHYSICS_CONFIG.maxTurboSpeed * PHYSICS_CONFIG.speedToKmhFactor).toBe(150);

		expect(computeDifficultyTier(0)).toBe(0);
		expect(computeDifficultyTier(500)).toBe(1);
		expect(computeDifficultyTier(1400)).toBe(2);
		expect(computeDifficultyTier(2800)).toBe(3);
		expect(computeDifficultyTier(4800)).toBe(4);
	});

	test("biomes transition randomly every 1000m across snow, amazon rainforest, pantanal wetlands, and sertao drought", () => {
		expect(getBiomeForDistance(0, 1337).id).toBe("alpine_summit");

		// Never repeats the same biome consecutively across 1,000 m boundaries
		const seen = new Set<string>();
		for (let seed = 1; seed <= 12; seed += 1) {
			let prevId = getBiomeForDistance(0, seed).id;
			seen.add(prevId);
			for (let km = 1; km <= 6; km += 1) {
				const curId = getBiomeForDistance(km * 1000 + 50, seed).id;
				expect(curId).not.toBe(prevId);
				seen.add(curId);
				prevId = curId;
			}
		}
		expect(seen.has("alpine_summit")).toBe(true);
		expect(seen.has("amazon_forest")).toBe(true);
		expect(seen.has("swamp")).toBe(true);
		expect(seen.has("drought")).toBe(true);

		const transition = getBiomeBlend(940, 1337);
		expect(transition.current.id).toBe("alpine_summit");
		expect(transition.next.id).not.toBe("alpine_summit");
		expect(transition.blend).toBeGreaterThan(0);
		expect(transition.blend).toBeLessThan(1);
	});

	test("determinism: identical seeds and inputs produce identical snapshots", () => {
		const simA = new SkatyngSimulation({ seed: 1337 });
		const simB = new SkatyngSimulation({ seed: 1337 });
		simA.startRun(1337);
		simB.startRun(1337);

		for (let i = 0; i < 180; i += 1) {
			if (i === 25) {
				simA.queueAction("right");
				simB.queueAction("right");
			}
			if (i === 70) {
				simA.queueAction("jump");
				simB.queueAction("jump");
			}
			simA.step(PHYSICS_CONFIG.fixedStepSeconds);
			simB.step(PHYSICS_CONFIG.fixedStepSeconds);
		}

		const a = simA.getSnapshot();
		const b = simB.getSnapshot();
		expect(a.distanceMeters).toBe(b.distanceMeters);
		expect(a.score).toBe(b.score);
		expect(a.coins).toBe(b.coins);
		expect(a.player.x).toBe(b.player.x);
		expect(a.player.y).toBe(b.player.y);
		expect(a.obstacles.length).toBe(b.obstacles.length);
		expect(a.obstacles.every((obs) => obs.z >= ROAD_CONFIG.initialSafeDistance - 20)).toBe(
			true,
		);
	});

	test("manual Board Shield activates at 100% charge after collecting enough coins", () => {
		const sim = new SkatyngSimulation({ seed: 3030 });
		sim.startRun(3030);
		sim.activatePowerUp("turbo", 4);
		sim.activatePowerUp("magnet", 8);

		stepSeconds(sim, 3.8);
		const chargedSnap = sim.getSnapshot();
		expect(chargedSnap.coins).toBeGreaterThanOrEqual(25);
		expect(chargedSnap.shieldCharge).toBe(100);

		sim.queueAction("shield");
		const afterActivate = sim.getSnapshot();
		expect(afterActivate.shieldCharge).toBe(0);
		expect(afterActivate.activePowerUps.some((p) => p.kind === "shield")).toBe(true);
	});

	test("pause and resume freeze distance progression accurately", () => {
		const sim = new SkatyngSimulation({ seed: 8080 });
		sim.startRun(8080);
		stepSeconds(sim, 0.5);
		const beforePause = sim.getSnapshot().distanceMeters;
		expect(beforePause).toBeGreaterThan(0);

		expect(sim.togglePause()).toBe("paused");
		stepSeconds(sim, 1.0);
		expect(sim.getSnapshot().distanceMeters).toBe(beforePause);

		expect(sim.togglePause()).toBe("playing");
		stepSeconds(sim, 0.5);
		expect(sim.getSnapshot().distanceMeters).toBeGreaterThan(beforePause);
	});
});
