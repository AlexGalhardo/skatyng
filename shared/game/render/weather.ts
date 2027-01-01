import * as THREE from "three";
import type { BiomeId } from "../config/biomes.ts";

export type WeatherKind = "clear_sun" | "partly_cloudy" | "snowfall" | "rain";

export interface WeatherVisualState {
	kind: WeatherKind;
	label: string;
	sunVisibility: number;
	cloudCover: number;
	fogMultiplier: number;
	roadWetness: number;
}

const WEATHER_LABELS: Record<WeatherKind, string> = {
	clear_sun: "Sunny",
	partly_cloudy: "Cloudy",
	snowfall: "Snowing",
	rain: "Raining",
};

const ALL_WEATHERS: readonly WeatherKind[] = [
	"clear_sun",
	"partly_cloudy",
	"snowfall",
	"rain",
] as const;

interface PrecipParticle {
	x: number;
	y: number;
	z: number;
	speedY: number;
	driftX: number;
	phase: number;
}

interface BirdEntity {
	group: THREE.Group;
	leftWing: THREE.Mesh;
	rightWing: THREE.Mesh;
	offsetX: number;
	offsetY: number;
	offsetZ: number;
	flapPhase: number;
}

const SNOW_COUNT = 320;
const RAIN_COUNT = 300;
const BIRD_COUNT = 7;

export class WeatherSystem {
	public readonly root = new THREE.Group();

	private currentKind: WeatherKind = "clear_sun";
	private weatherTimer = 18;
	private sunCyclePhase = 0;

	private sunVisibility = 1;
	private cloudCover = 0;
	private fogMultiplier = 1;
	private roadWetness = 0;

	private readonly snowMesh: THREE.InstancedMesh;
	private readonly rainMesh: THREE.InstancedMesh;
	private readonly snowParticles: PrecipParticle[] = [];
	private readonly rainParticles: PrecipParticle[] = [];
	private readonly dummy = new THREE.Object3D();

	// Flying bird flock (biome-tinted: eagles, Amazon macaws, Pantanal herons, Sertão carcarás)
	private readonly flockGroup = new THREE.Group();
	private readonly birds: BirdEntity[] = [];
	private birdBodyMat!: THREE.MeshStandardMaterial;
	private birdWingMat!: THREE.MeshStandardMaterial;
	private flockActive = false;
	private flockTimer = 2.5;
	private flockProgress = 0;
	private flockDuration = 14;
	private flockDirection: -1 | 1 = 1;
	private flockHeight = 10;

	public constructor() {
		// Pooled instanced snowflakes
		const snowGeo = new THREE.OctahedronGeometry(0.085, 0);
		const snowMat = new THREE.MeshBasicMaterial({
			color: 0xffffff,
			transparent: true,
			opacity: 0.88,
			depthWrite: false,
		});
		this.snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, SNOW_COUNT);
		this.snowMesh.frustumCulled = false;
		this.snowMesh.visible = false;
		this.root.add(this.snowMesh);

		for (let i = 0; i < SNOW_COUNT; i += 1) {
			this.snowParticles.push({
				x: (Math.random() - 0.5) * 38,
				y: Math.random() * 22,
				z: -Math.random() * 58 + 6,
				speedY: 2.8 + Math.random() * 2.4,
				driftX: (Math.random() - 0.5) * 2.2,
				phase: Math.random() * Math.PI * 2,
			});
		}

		// Pooled instanced rain streaks
		const rainGeo = new THREE.BoxGeometry(0.035, 1.35, 0.035);
		const rainMat = new THREE.MeshBasicMaterial({
			color: 0xcbe8ff,
			transparent: true,
			opacity: 0.55,
			depthWrite: false,
		});
		this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
		this.rainMesh.frustumCulled = false;
		this.rainMesh.visible = false;
		this.root.add(this.rainMesh);

		for (let i = 0; i < RAIN_COUNT; i += 1) {
			this.rainParticles.push({
				x: (Math.random() - 0.5) * 36,
				y: Math.random() * 24,
				z: -Math.random() * 55 + 6,
				speedY: 28 + Math.random() * 12,
				driftX: -2.4,
				phase: Math.random() * Math.PI * 2,
			});
		}

		// Articulated 3D alpine bird flock
		this.buildBirdFlock();
		this.flockGroup.visible = false;
		this.root.add(this.flockGroup);
	}

	private buildBirdFlock(): void {
		this.birdBodyMat = new THREE.MeshStandardMaterial({
			color: 0x1e293b,
			roughness: 0.65,
			metalness: 0.1,
		});
		this.birdWingMat = new THREE.MeshStandardMaterial({
			color: 0x334155,
			roughness: 0.6,
			metalness: 0.08,
		});
		const bodyGeo = new THREE.ConeGeometry(0.18, 0.92, 6);
		bodyGeo.rotateX(Math.PI / 2);
		const wingGeo = new THREE.BoxGeometry(1.05, 0.05, 0.36);

		const vOffsets: Array<[number, number, number]> = [
			[0, 0, 0],
			[-2.2, 0.45, 1.5],
			[2.1, -0.35, 1.6],
			[-4.1, 0.8, 3.1],
			[4.0, -0.25, 3.2],
			[-5.8, 1.1, 4.7],
			[5.6, 0.15, 4.8],
		];

		for (let i = 0; i < BIRD_COUNT; i += 1) {
			const bird = new THREE.Group();
			const body = new THREE.Mesh(bodyGeo, this.birdBodyMat);
			bird.add(body);

			const leftWing = new THREE.Mesh(wingGeo, this.birdWingMat);
			leftWing.position.set(-0.5, 0, 0);
			const rightWing = new THREE.Mesh(wingGeo, this.birdWingMat);
			rightWing.position.set(0.5, 0, 0);
			bird.add(leftWing, rightWing);

			const [ox, oy, oz] = vOffsets[i] ?? [0, 0, 0];
			this.flockGroup.add(bird);
			this.birds.push({
				group: bird,
				leftWing,
				rightWing,
				offsetX: ox,
				offsetY: oy,
				offsetZ: oz,
				flapPhase: i * 0.9,
			});
		}
	}

	private pickNextWeather(): void {
		const candidates = ALL_WEATHERS.filter((w) => w !== this.currentKind);
		const next = candidates[Math.floor(Math.random() * candidates.length)] ?? "clear_sun";
		this.currentKind = next;
		// Each weather effect lasts randomly 15 to 30 seconds
		this.weatherTimer = 15 + Math.random() * 15;
	}

	public update(
		dt: number,
		elapsed: number,
		playerX: number,
		speed: number,
		biomeId: BiomeId = "alpine_summit",
	): WeatherVisualState {
		this.weatherTimer -= dt;
		if (this.weatherTimer <= 0) {
			this.pickNextWeather();
		}

		// Sun periodically peeks through & hides behind clouds even during clear/cloudy phases
		this.sunCyclePhase += dt * 0.28;
		let targetSun = 1.0;
		let targetCloud = 0.08;
		let targetFog = 1.0;
		let targetWet = 0.0;

		switch (this.currentKind) {
			case "clear_sun":
				targetSun = 0.85 + 0.15 * Math.sin(this.sunCyclePhase);
				targetCloud = 0.08;
				targetFog = 0.95;
				targetWet = 0;
				break;
			case "partly_cloudy":
				// Sun visibly fades behind passing mountain clouds and re-emerges
				targetSun = 0.22 + 0.65 * (0.5 + 0.5 * Math.sin(this.sunCyclePhase * 1.4));
				targetCloud = 0.55;
				targetFog = 1.15;
				targetWet = 0;
				break;
			case "snowfall":
				targetSun = 0.35;
				targetCloud = 0.72;
				targetFog = 1.42;
				targetWet = 0.18;
				break;
			case "rain":
				targetSun = 0.12;
				targetCloud = 0.88;
				targetFog = 1.38;
				targetWet = 1.0;
				break;
		}

		const blend = 1 - Math.exp(-1.2 * dt);
		this.sunVisibility += (targetSun - this.sunVisibility) * blend;
		this.cloudCover += (targetCloud - this.cloudCover) * blend;
		this.fogMultiplier += (targetFog - this.fogMultiplier) * blend;
		this.roadWetness += (targetWet - this.roadWetness) * blend;

		// Update snow particles
		const snowActive = this.currentKind === "snowfall";
		this.snowMesh.visible = snowActive;
		if (snowActive) {
			for (let i = 0; i < SNOW_COUNT; i += 1) {
				const p = this.snowParticles[i]!;
				p.y -= p.speedY * dt;
				p.x += (p.driftX + Math.sin(elapsed * 2.2 + p.phase) * 1.4) * dt;
				p.z += speed * 0.48 * dt;
				if (p.y < -2 || p.z > 10) {
					p.x = playerX + (Math.random() - 0.5) * 38;
					p.y = 14 + Math.random() * 10;
					p.z = -Math.random() * 58 + 4;
				}
				this.dummy.position.set(p.x, p.y, p.z);
				this.dummy.rotation.set(elapsed + p.phase, elapsed * 0.8, 0);
				this.dummy.scale.setScalar(0.85 + Math.sin(p.phase) * 0.3);
				this.dummy.updateMatrix();
				this.snowMesh.setMatrixAt(i, this.dummy.matrix);
			}
			this.snowMesh.instanceMatrix.needsUpdate = true;
		}

		// Update rain streaks
		const rainActive = this.currentKind === "rain";
		this.rainMesh.visible = rainActive;
		if (rainActive) {
			for (let i = 0; i < RAIN_COUNT; i += 1) {
				const p = this.rainParticles[i]!;
				p.y -= p.speedY * dt;
				p.x += p.driftX * dt;
				p.z += speed * 0.72 * dt;
				if (p.y < -2 || p.z > 10) {
					p.x = playerX + (Math.random() - 0.5) * 34;
					p.y = 15 + Math.random() * 11;
					p.z = -Math.random() * 54 + 4;
				}
				this.dummy.position.set(p.x, p.y, p.z);
				this.dummy.rotation.set(0.18, 0, 0.08);
				this.dummy.scale.set(1, 1, 1);
				this.dummy.updateMatrix();
				this.rainMesh.setMatrixAt(i, this.dummy.matrix);
			}
			this.rainMesh.instanceMatrix.needsUpdate = true;
		}

		// Update flying biome-themed birds (frequent visible flocks across the sky)
		this.updateBirds(dt, elapsed, biomeId);

		return {
			kind: this.currentKind,
			label: WEATHER_LABELS[this.currentKind],
			sunVisibility: this.sunVisibility,
			cloudCover: this.cloudCover,
			fogMultiplier: this.fogMultiplier,
			roadWetness: this.roadWetness,
		};
	}

	private updateBirds(dt: number, elapsed: number, biomeId: BiomeId): void {
		if (biomeId === "amazon_forest") {
			this.birdBodyMat.color.setHex(0xdc2626);
			this.birdWingMat.color.setHex(0xfacc15);
		} else if (biomeId === "swamp") {
			this.birdBodyMat.color.setHex(0xf8fafc);
			this.birdWingMat.color.setHex(0xe2e8f0);
		} else if (biomeId === "drought") {
			this.birdBodyMat.color.setHex(0x7c2d12);
			this.birdWingMat.color.setHex(0xb45309);
		} else {
			this.birdBodyMat.color.setHex(0x1e293b);
			this.birdWingMat.color.setHex(0x334155);
		}

		if (!this.flockActive) {
			this.flockTimer -= dt;
			if (this.flockTimer <= 0) {
				this.flockActive = true;
				this.flockProgress = 0;
				this.flockDuration = 12 + Math.random() * 6;
				this.flockDirection = Math.random() > 0.5 ? 1 : -1;
				this.flockHeight = 8.5 + Math.random() * 5.5;
				this.flockGroup.visible = true;
			}
			return;
		}

		this.flockProgress += dt / this.flockDuration;
		if (this.flockProgress >= 1) {
			this.flockActive = false;
			this.flockGroup.visible = false;
			this.flockTimer = 6 + Math.random() * 5;
			return;
		}

		const t = this.flockProgress;
		const centerX = this.flockDirection * (-38 + t * 76);
		const centerY = this.flockHeight + Math.sin(t * Math.PI * 2) * 1.8;
		const centerZ = -48 + Math.sin(t * Math.PI) * 16;
		const headingYaw = this.flockDirection > 0 ? Math.PI / 2.2 : -Math.PI / 2.2;

		for (const bird of this.birds) {
			bird.group.position.set(
				centerX + bird.offsetX * this.flockDirection,
				centerY + bird.offsetY + Math.sin(elapsed * 2.5 + bird.flapPhase) * 0.25,
				centerZ + bird.offsetZ,
			);
			bird.group.rotation.y = headingYaw;
			const flap = Math.sin(elapsed * 9.5 + bird.flapPhase) * 0.55;
			bird.leftWing.rotation.z = flap;
			bird.rightWing.rotation.z = -flap;
		}
	}

	public dispose(): void {
		this.snowMesh.geometry.dispose();
		(this.snowMesh.material as THREE.Material).dispose();
		this.rainMesh.geometry.dispose();
		(this.rainMesh.material as THREE.Material).dispose();
	}
}
