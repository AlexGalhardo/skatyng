import { describe, expect, test } from "bun:test";
import { LANES, OBSTACLE_SPECS } from "../shared/game/config/constants.ts";
import {
	PATTERN_TEMPLATES,
	isPatternSolvable,
	mirrorLane,
	selectPatternForTier,
} from "../shared/game/simulation/patterns.ts";
import { SeededRng } from "../shared/game/simulation/rng.ts";

describe("Procedural pattern solvability invariants", () => {
	test("every authored pattern template is mathematically solvable (original & mirrored)", () => {
		for (const template of PATTERN_TEMPLATES) {
			expect(isPatternSolvable(template)).toBe(true);

			if (template.mirrorable) {
				const mirrored = {
					...template,
					obstacles: template.obstacles.map((obs) => ({
						...obs,
						lane: mirrorLane(obs.lane, true),
					})),
				};
				expect(isPatternSolvable(mirrored)).toBe(true);
			}
		}
	});

	test("every obstacle stays within chunk bounds with entry/exit breathing clearance", () => {
		for (const template of PATTERN_TEMPLATES) {
			for (const obs of template.obstacles) {
				const halfLen = OBSTACLE_SPECS[obs.kind].length / 2;
				expect(obs.zOffset - halfLen).toBeGreaterThanOrEqual(4);
				expect(obs.zOffset + halfLen).toBeLessThanOrEqual(template.length - 3);
				expect(LANES).toContain(obs.lane);
			}
		}
	});

	test("1,000 deterministic multi-chunk streams across all tiers never repeat consecutively or fail solvability", () => {
		for (let seed = 1; seed <= 1000; seed += 1) {
			const rng = new SeededRng(seed * 7919);
			let lastId: string | null = null;
			for (let tier = 0; tier <= 4; tier += 1) {
				const pattern = selectPatternForTier(tier, rng, lastId);
				expect(isPatternSolvable(pattern)).toBe(true);
				if (lastId !== null) {
					expect(pattern.id).not.toBe(lastId);
				}
				lastId = pattern.id;
			}
		}
	});
});
