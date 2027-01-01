import { describe, expect, test } from "bun:test";
import { generateEnvironmentSegment } from "../shared/game/render/procedural-terrain.ts";

describe("Infinite procedural downhill environment generator", () => {
	test("generates valid mountain props across arbitrary huge segment indices", () => {
		const indices = [0, 1, 15, 250, 5000, 100000];
		for (const idx of indices) {
			const seg = generateEnvironmentSegment(2026, idx);
			expect(seg.segmentIndex).toBe(idx);
			expect(seg.cliffs.length).toBeGreaterThanOrEqual(2);
			expect(seg.trees.length).toBeGreaterThanOrEqual(4);
			for (const tree of seg.trees) {
				// Trees always stay outside the wide 13.6m paved highway + guardrails
				expect(Math.abs(tree.x)).toBeGreaterThan(8.8);
			}
			for (const cliff of seg.cliffs) {
				expect(Math.abs(cliff.x)).toBeGreaterThan(17);
			}
		}
	});

	test("is deterministic for the same seed and segment index, and varies across consecutive segments", () => {
		const a1 = generateEnvironmentSegment(9999, 42);
		const a2 = generateEnvironmentSegment(9999, 42);
		expect(a1).toEqual(a2);

		const next = generateEnvironmentSegment(9999, 43);
		expect(next.trees).not.toEqual(a1.trees);
		expect(next.cliffs).not.toEqual(a1.cliffs);
	});
});
