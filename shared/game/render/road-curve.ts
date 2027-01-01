export interface CurveSample {
	offsetX: number;
	yaw: number;
}

/**
 * Smooth multi-harmonic alpine switchback curvature as a function of world distance Z.
 * Sweeps gracefully left and right so the mountain highway winds around the peak.
 */
export function getMountainCurvature(worldZ: number): number {
	return Math.sin(worldZ * 0.0062) * 0.00175 + Math.sin(worldZ * 0.0027 + 1.15) * 0.0012;
}

/**
 * Computes lateral curve displacement and tangent yaw for a world object at Three.js Z
 * (negative = ahead of skater, 0 = skater position).
 */
export function sampleRoadCurve(threeZ: number, curvature: number): CurveSample {
	if (threeZ >= 0) {
		return { offsetX: 0, yaw: 0 };
	}
	const d = -threeZ;
	const offsetX = curvature * d * d;
	const yaw = -Math.atan(2 * curvature * d);
	return { offsetX, yaw };
}
