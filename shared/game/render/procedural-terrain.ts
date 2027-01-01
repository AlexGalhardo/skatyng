import { SeededRng } from "../simulation/rng.ts";

export interface ProceduralTreePlacement {
	x: number;
	z: number;
	scale: number;
	variant: 0 | 1;
}

export interface ProceduralCliffPlacement {
	side: -1 | 1;
	x: number;
	z: number;
	radius: number;
	height: number;
	rotationY: number;
	hasSnowCap: boolean;
}

export type RoadsideLandmarkKind = "none" | "cabin" | "slalom_flags" | "rock_cluster";

export interface ProceduralLandmarkPlacement {
	kind: RoadsideLandmarkKind;
	side: -1 | 1;
	x: number;
	z: number;
	rotationY: number;
}

export interface ProceduralSegmentLayout {
	segmentIndex: number;
	cliffs: readonly ProceduralCliffPlacement[];
	trees: readonly ProceduralTreePlacement[];
	landmark: ProceduralLandmarkPlacement;
}

/**
 * Deterministically generates infinite surrounding mountain environment props for
 * any highway segment index (0 -> infinity) from the active run seed, scaled to
 * frame the wide 13.6m 3-lane alpine downhill highway.
 */
export function generateEnvironmentSegment(
	runSeed: number,
	segmentIndex: number,
): ProceduralSegmentLayout {
	const mixedSeed = ((runSeed >>> 0) ^ Math.imul((segmentIndex + 1024) | 0, 0x9e3779b1)) >>> 0;
	const rng = new SeededRng(mixedSeed || 1);

	const cliffs: ProceduralCliffPlacement[] = [];
	for (const side of [-1, 1] as const) {
		const count = rng.chance(0.5) ? 2 : 1;
		for (let i = 0; i < count; i += 1) {
			const radius = 7.5 + rng.next() * 5.2;
			const height = 11.5 + rng.next() * 14.5;
			const x = side * (19.0 + rng.next() * 8.5);
			const z = -9 + rng.next() * 18;
			cliffs.push({
				side,
				x: Number(x.toFixed(2)),
				z: Number(z.toFixed(2)),
				radius: Number(radius.toFixed(2)),
				height: Number(height.toFixed(2)),
				rotationY: Number((rng.next() * Math.PI * 2).toFixed(2)),
				hasSnowCap: height > 14.0,
			});
		}
	}

	const trees: ProceduralTreePlacement[] = [];
	for (const side of [-1, 1] as const) {
		const treeCount = rng.int(3, 6);
		for (let i = 0; i < treeCount; i += 1) {
			const x = side * (9.4 + rng.next() * 7.2);
			const z = -10.5 + (i + rng.next() * 0.7) * (21 / treeCount);
			const scale = 0.85 + rng.next() * 0.7;
			trees.push({
				x: Number(x.toFixed(2)),
				z: Number(z.toFixed(2)),
				scale: Number(scale.toFixed(2)),
				variant: rng.chance(0.5) ? 0 : 1,
			});
		}
	}

	let landmarkKind: RoadsideLandmarkKind = "none";
	const roll = rng.next();
	if (roll < 0.34) {
		landmarkKind = "cabin";
	} else if (roll < 0.66) {
		landmarkKind = "slalom_flags";
	} else if (roll < 0.88) {
		landmarkKind = "rock_cluster";
	}

	const landmarkSide: -1 | 1 = rng.chance(0.5) ? -1 : 1;
	const landmark: ProceduralLandmarkPlacement = {
		kind: landmarkKind,
		side: landmarkSide,
		x: Number((landmarkSide * (12.0 + rng.next() * 2.8)).toFixed(2)),
		z: Number((-6 + rng.next() * 12).toFixed(2)),
		rotationY: Number(
			(
				(landmarkSide > 0 ? -Math.PI / 2.2 : Math.PI / 2.2) +
				(rng.next() - 0.5) * 0.35
			).toFixed(2),
		),
	};

	return {
		segmentIndex,
		cliffs,
		trees,
		landmark,
	};
}
