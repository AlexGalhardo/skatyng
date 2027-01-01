import * as THREE from "three";

interface ParticleSlot {
	active: boolean;
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	life: number;
	maxLife: number;
	scale: number;
	gravity: number;
}

const MAX_PARTICLES = 220;

export class ParticlePool {
	public readonly mesh: THREE.InstancedMesh;
	private readonly slots: ParticleSlot[] = [];
	private readonly dummy = new THREE.Object3D();
	private readonly colorScratch = new THREE.Color();
	private cursor = 0;

	public constructor() {
		const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
		const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
		this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mesh.frustumCulled = false;

		for (let i = 0; i < MAX_PARTICLES; i += 1) {
			this.slots.push({
				active: false,
				x: 0,
				y: -100,
				z: 0,
				vx: 0,
				vy: 0,
				vz: 0,
				life: 0,
				maxLife: 1,
				scale: 0,
				gravity: -16,
			});
			this.dummy.position.set(0, -100, 0);
			this.dummy.scale.setScalar(0);
			this.dummy.updateMatrix();
			this.mesh.setMatrixAt(i, this.dummy.matrix);
			this.mesh.setColorAt(i, this.colorScratch.setHex(0xffffff));
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		if (this.mesh.instanceColor) {
			this.mesh.instanceColor.needsUpdate = true;
		}
	}

	public emitBurst(
		x: number,
		y: number,
		z: number,
		colorHex: number,
		count: number,
		spread = 5,
		upward = 4,
		scale = 1,
	): void {
		this.colorScratch.setHex(colorHex);
		for (let i = 0; i < count; i += 1) {
			const index = this.cursor;
			this.cursor = (this.cursor + 1) % MAX_PARTICLES;
			const slot = this.slots[index]!;
			slot.active = true;
			slot.x = x + (Math.random() - 0.5) * 0.35;
			slot.y = y + (Math.random() - 0.5) * 0.35;
			slot.z = z + (Math.random() - 0.5) * 0.35;
			slot.vx = (Math.random() - 0.5) * spread * 2;
			slot.vy = Math.random() * upward + 1.2;
			slot.vz = (Math.random() - 0.5) * spread + 4;
			slot.maxLife = 0.28 + Math.random() * 0.34;
			slot.life = slot.maxLife;
			slot.scale = scale * (0.7 + Math.random() * 0.6);
			slot.gravity = -18;
			this.mesh.setColorAt(index, this.colorScratch);
		}
		if (this.mesh.instanceColor) {
			this.mesh.instanceColor.needsUpdate = true;
		}
	}

	public emitSpeedStreak(x: number, y: number, z: number, colorHex = 0xe0f2fe): void {
		const index = this.cursor;
		this.cursor = (this.cursor + 1) % MAX_PARTICLES;
		const slot = this.slots[index]!;
		slot.active = true;
		slot.x = x;
		slot.y = y;
		slot.z = z;
		slot.vx = 0;
		slot.vy = 0;
		slot.vz = 42;
		slot.maxLife = 0.38;
		slot.life = slot.maxLife;
		slot.scale = 0.45;
		slot.gravity = 0;
		this.mesh.setColorAt(index, this.colorScratch.setHex(colorHex));
		if (this.mesh.instanceColor) {
			this.mesh.instanceColor.needsUpdate = true;
		}
	}

	public update(dt: number): void {
		let dirty = false;
		for (let i = 0; i < MAX_PARTICLES; i += 1) {
			const slot = this.slots[i]!;
			if (!slot.active) {
				continue;
			}
			dirty = true;
			slot.life -= dt;
			if (slot.life <= 0) {
				slot.active = false;
				this.dummy.position.set(0, -100, 0);
				this.dummy.scale.setScalar(0);
				this.dummy.updateMatrix();
				this.mesh.setMatrixAt(i, this.dummy.matrix);
				continue;
			}

			slot.vy += slot.gravity * dt;
			slot.x += slot.vx * dt;
			slot.y += slot.vy * dt;
			slot.z += slot.vz * dt;

			const norm = slot.life / slot.maxLife;
			this.dummy.position.set(slot.x, slot.y, slot.z);
			if (slot.gravity === 0) {
				// Elongated speed wind streak
				this.dummy.scale.set(0.22, 0.22, 6.5 * norm);
			} else {
				this.dummy.scale.setScalar(slot.scale * norm);
			}
			this.dummy.rotation.set(slot.life * 6, slot.life * 8, 0);
			this.dummy.updateMatrix();
			this.mesh.setMatrixAt(i, this.dummy.matrix);
		}
		if (dirty) {
			this.mesh.instanceMatrix.needsUpdate = true;
		}
	}

	public dispose(): void {
		this.mesh.geometry.dispose();
		if (this.mesh.material instanceof THREE.Material) {
			this.mesh.material.dispose();
		}
	}
}
