/**
 * Deterministic Mulberry32 PRNG so runs and procedural chunks are 100% reproducible.
 */
export class SeededRng {
	private state: number;

	public constructor(seed: number) {
		this.state = seed >>> 0 || 0x9e3779b9;
	}

	public next(): number {
		let t = (this.state += 0x6d2b79f5);
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}

	public int(minInclusive: number, maxInclusive: number): number {
		if (maxInclusive <= minInclusive) {
			return minInclusive;
		}
		return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
	}

	public pick<T>(items: readonly T[]): T {
		const index = Math.floor(this.next() * items.length);
		return items[Math.min(index, items.length - 1)]!;
	}

	public chance(probability: number): boolean {
		return this.next() < probability;
	}
}
