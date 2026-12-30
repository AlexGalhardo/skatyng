import * as THREE from "three";
import { PHYSICS_CONFIG } from "../config/constants.ts";
import type { SimulationEvent, SimulationSnapshot } from "../simulation/types.ts";
import { MountainEnvironment } from "./environment.ts";
import { createCoinMesh, createObstacleMesh, createPowerUpMesh } from "./obstacle-meshes.ts";
import { ParticlePool } from "./particles.ts";
import { SkaterRig } from "./skater-mesh.ts";

export class SceneRenderer {
	private readonly container: HTMLElement;
	private readonly renderer: THREE.WebGLRenderer;
	private readonly scene: THREE.Scene;
	private readonly camera: THREE.PerspectiveCamera;
	private readonly sunLight: THREE.DirectionalLight;
	private readonly hemiLight: THREE.HemisphereLight;
	private readonly worldRoot = new THREE.Group();
	private readonly environment = new MountainEnvironment();
	private readonly skater = new SkaterRig();
	private readonly particles = new ParticlePool();

	private readonly obstacleMeshes = new Map<number, THREE.Group>();
	private readonly coinMeshes = new Map<number, THREE.Group>();
	private readonly powerUpMeshes = new Map<number, THREE.Group>();

	private cameraX = 0;
	private cameraY = 5.4;
	private cameraFov = 62;
	private cameraRoll = 0;
	private shakeMagnitude = 0;
	private shakeEnabled = true;
	private highQuality = true;
	private elapsed = 0;
	private windStreakTimer = 0;

	public constructor(container: HTMLElement) {
		this.container = container;

		this.renderer = new THREE.WebGLRenderer({
			antialias: true,
			powerPreference: "high-performance",
		});
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.08;
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		this.renderer.setSize(
			container.clientWidth || window.innerWidth,
			container.clientHeight || window.innerHeight,
		);
		this.renderer.domElement.className = "block h-full w-full";
		container.appendChild(this.renderer.domElement);

		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0x2692ff);
		this.scene.fog = new THREE.Fog(0xa8e4ff, 68, 195);

		const aspect =
			(container.clientWidth || window.innerWidth) /
			Math.max(1, container.clientHeight || window.innerHeight);
		this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 260);
		this.camera.position.set(0, 5.4, 9.2);

		// Vibrant stylized cartoon lighting
		this.hemiLight = new THREE.HemisphereLight(0xc2ecff, 0x4b6584, 1.35);
		this.scene.add(this.hemiLight);

		this.sunLight = new THREE.DirectionalLight(0xfff8e1, 1.65);
		this.sunLight.position.set(18, 34, 22);
		this.scene.add(this.sunLight);

		// Gentle downward pitch sells descending down a mountain highway into the valley ahead
		this.worldRoot.rotation.x = -0.04;
		this.scene.add(this.worldRoot);

		this.worldRoot.add(this.environment.root);
		this.worldRoot.add(this.skater.root);
		this.worldRoot.add(this.particles.mesh);
	}

	public setQuality(highQuality: boolean): void {
		this.highQuality = highQuality;
		this.renderer.setPixelRatio(highQuality ? Math.min(window.devicePixelRatio || 1, 2) : 1);
	}

	public setCameraShakeEnabled(enabled: boolean): void {
		this.shakeEnabled = enabled;
		if (!enabled) {
			this.shakeMagnitude = 0;
		}
	}

	public resize(): void {
		const width = Math.max(1, this.container.clientWidth || window.innerWidth);
		const height = Math.max(1, this.container.clientHeight || window.innerHeight);
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		this.renderer.setPixelRatio(
			this.highQuality ? Math.min(window.devicePixelRatio || 1, 2) : 1,
		);
		this.renderer.setSize(width, height);
	}

	public triggerEvents(events: readonly SimulationEvent[]): void {
		for (const event of events) {
			switch (event.type) {
				case "lane_switch":
					this.particles.emitBurst(
						event.x,
						event.y + 0.15,
						0.4,
						0xfef08a,
						6,
						3.2,
						2.5,
						0.75,
					);
					break;
				case "jump":
					this.particles.emitBurst(
						event.x,
						event.y + 0.15,
						0.3,
						event.superJump ? 0x2dd4bf : 0xf8fafc,
						event.superJump ? 14 : 8,
						4,
						3.8,
						0.9,
					);
					break;
				case "land":
					this.particles.emitBurst(
						event.x,
						event.y + 0.12,
						0.2,
						event.hardSlam ? 0xffbe0b : 0xe2e8f0,
						event.hardSlam ? 14 : 7,
						4.5,
						3.2,
						0.9,
					);
					if (event.hardSlam && this.shakeEnabled) {
						this.shakeMagnitude = Math.max(this.shakeMagnitude, 0.18);
					}
					break;
				case "coin":
					this.particles.emitBurst(event.x, event.y, 0, 0xffca28, 7, 3.5, 4.2, 0.85);
					break;
				case "powerup":
					this.particles.emitBurst(event.x, event.y + 0.8, 0, 0x38bdf8, 18, 6.2, 6, 1.15);
					break;
				case "near_miss":
					this.particles.emitBurst(event.x, event.y, -0.4, 0xfde047, 10, 4.5, 4.5, 0.9);
					break;
				case "shield_break":
					this.particles.emitBurst(event.x, event.y, -0.5, 0x38bdf8, 32, 9.5, 7, 1.35);
					if (this.shakeEnabled) {
						this.shakeMagnitude = Math.max(this.shakeMagnitude, 0.45);
					}
					break;
				case "crash":
					this.particles.emitBurst(event.x, event.y, -0.4, 0xff595e, 34, 9.5, 8, 1.4);
					if (this.shakeEnabled) {
						this.shakeMagnitude = Math.max(this.shakeMagnitude, 0.65);
					}
					break;
				default:
					break;
			}
		}
	}

	public render(snapshot: SimulationSnapshot, dt: number): void {
		this.elapsed += dt;
		const player = snapshot.player;

		this.environment.update(
			player.z,
			snapshot.seed,
			this.elapsed,
			this.scene,
			this.sunLight,
			this.hemiLight,
		);
		this.skater.update(player, snapshot.speed, snapshot.activePowerUps, dt, this.elapsed);

		this.syncObstacles(snapshot);
		this.syncCoins(snapshot);
		this.syncPowerUps(snapshot);

		// Ambient speed wind streaks & Turbo exhaust particles
		if (snapshot.mode === "playing") {
			if (player.turboActive) {
				this.particles.emitBurst(
					player.x,
					player.y + 0.25,
					1.0,
					0xff7b00,
					2,
					1.2,
					0.5,
					0.95,
				);
			}
			this.windStreakTimer -= dt;
			const speedNorm = Math.max(
				0,
				(snapshot.speed - PHYSICS_CONFIG.baseSpeed) /
					(PHYSICS_CONFIG.maxSpeed - PHYSICS_CONFIG.baseSpeed),
			);
			if (this.windStreakTimer <= 0 && (speedNorm > 0.22 || player.turboActive)) {
				const side = Math.random() > 0.5 ? 1 : -1;
				this.particles.emitSpeedStreak(
					player.x + side * (4.2 + Math.random() * 2.5),
					player.y + 1.4 + Math.random() * 3.2,
					-35,
					player.turboActive ? 0xfde047 : 0xe0f2fe,
				);
				this.windStreakTimer = player.turboActive
					? 0.04
					: Math.max(0.05, 0.22 - speedNorm * 0.14);
			}
		}

		this.particles.update(dt);
		this.updateCamera(snapshot, dt);
		this.renderer.render(this.scene, this.camera);
	}

	private syncObstacles(snapshot: SimulationSnapshot): void {
		const activeIds = new Set<number>();
		const playerZ = snapshot.player.z;

		for (const obs of snapshot.obstacles) {
			if (obs.cleared) {
				continue;
			}
			activeIds.add(obs.id);
			let mesh = this.obstacleMeshes.get(obs.id);
			if (!mesh) {
				mesh = createObstacleMesh(obs);
				this.obstacleMeshes.set(obs.id, mesh);
				this.worldRoot.add(mesh);
			}
			mesh.position.set(obs.x, 0, -(obs.z - playerZ));
		}

		for (const [id, mesh] of this.obstacleMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.obstacleMeshes.delete(id);
			}
		}
	}

	private syncCoins(snapshot: SimulationSnapshot): void {
		const activeIds = new Set<number>();
		const playerZ = snapshot.player.z;

		for (const coin of snapshot.coinEntities) {
			if (coin.collected) {
				continue;
			}
			activeIds.add(coin.id);
			let mesh = this.coinMeshes.get(coin.id);
			if (!mesh) {
				mesh = createCoinMesh();
				this.coinMeshes.set(coin.id, mesh);
				this.worldRoot.add(mesh);
			}
			const bob = Math.sin(this.elapsed * 4.5 + coin.id * 0.5) * 0.12;
			mesh.position.set(coin.x, coin.y + bob, -(coin.z - playerZ));
			mesh.rotation.y = this.elapsed * 3.4 + coin.id * 0.3;
		}

		for (const [id, mesh] of this.coinMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.coinMeshes.delete(id);
			}
		}
	}

	private syncPowerUps(snapshot: SimulationSnapshot): void {
		const activeIds = new Set<number>();
		const playerZ = snapshot.player.z;

		for (const powerUp of snapshot.powerUpEntities) {
			if (powerUp.collected) {
				continue;
			}
			activeIds.add(powerUp.id);
			let mesh = this.powerUpMeshes.get(powerUp.id);
			if (!mesh) {
				mesh = createPowerUpMesh(powerUp.kind);
				this.powerUpMeshes.set(powerUp.id, mesh);
				this.worldRoot.add(mesh);
			}
			const bob = Math.sin(this.elapsed * 3.6 + powerUp.id) * 0.2;
			mesh.position.set(powerUp.x, powerUp.y + bob, -(powerUp.z - playerZ));
			mesh.rotation.y = this.elapsed * 2.2;
		}

		for (const [id, mesh] of this.powerUpMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.powerUpMeshes.delete(id);
			}
		}
	}

	private updateCamera(snapshot: SimulationSnapshot, dt: number): void {
		const player = snapshot.player;
		const smooth = 1 - Math.exp(-8.5 * dt);

		if (snapshot.mode === "menu") {
			// Scenic cinematic orbit over the downhill mountain highway for the Main Menu
			const sway = Math.sin(this.elapsed * 0.45) * 2.4;
			this.camera.position.set(sway, 5.1, 8.4);
			this.camera.fov = 60;
			this.camera.updateProjectionMatrix();
			this.camera.lookAt(0, 1.1, -20);
			return;
		}

		const targetX = player.x * 0.62;
		const targetY = 5.5 + player.y * 0.72 + (player.turboActive ? 1.4 : 0);
		this.cameraX += (targetX - this.cameraX) * smooth;
		this.cameraY += (targetY - this.cameraY) * smooth;

		// Dynamic FOV widens smoothly with downhill velocity and Turbo Glide
		const speedRatio = Math.max(
			0,
			Math.min(
				1.35,
				(snapshot.speed - PHYSICS_CONFIG.baseSpeed) /
					(PHYSICS_CONFIG.maxSpeed - PHYSICS_CONFIG.baseSpeed),
			),
		);
		const targetFov = 62 + speedRatio * 12 + (player.turboActive ? 7 : 0);
		this.cameraFov += (targetFov - this.cameraFov) * (1 - Math.exp(-5 * dt));
		if (Math.abs(this.camera.fov - this.cameraFov) > 0.05) {
			this.camera.fov = this.cameraFov;
			this.camera.updateProjectionMatrix();
		}

		// Subtle camera banking into lane carves
		const targetRoll = Math.max(-0.07, Math.min(0.07, -player.lateralVelocity * 0.004));
		this.cameraRoll += (targetRoll - this.cameraRoll) * smooth;

		// Decaying impact screen shake
		let shakeX = 0;
		let shakeY = 0;
		if (this.shakeMagnitude > 0.005) {
			shakeX = (Math.random() - 0.5) * this.shakeMagnitude;
			shakeY = (Math.random() - 0.5) * this.shakeMagnitude;
			this.shakeMagnitude *= Math.exp(-10 * dt);
		} else {
			this.shakeMagnitude = 0;
		}

		const zOffset = player.turboActive ? 10.6 : 9.1;
		this.camera.position.set(this.cameraX + shakeX, this.cameraY + shakeY, zOffset);
		this.camera.lookAt(player.x * 0.45, player.y * 0.65 + 0.95, -22);
		this.camera.rotation.z += this.cameraRoll;
	}

	public dispose(): void {
		this.particles.dispose();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
