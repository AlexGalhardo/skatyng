import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { getBiomeForDistance } from "../config/biomes.ts";
import { PHYSICS_CONFIG, ROAD_CONFIG } from "../config/constants.ts";
import type { SimulationEvent, SimulationSnapshot } from "../simulation/types.ts";
import { MountainEnvironment } from "./environment.ts";
import { createCoinMesh, createObstacleMesh, createPowerUpMesh } from "./obstacle-meshes.ts";
import { ParticlePool } from "./particles.ts";
import { createAlpineEnvironmentMap } from "./pbr-materials.ts";
import { getMountainCurvature, sampleRoadCurve } from "./road-curve.ts";
import { SkaterRig } from "./skater-mesh.ts";
import { WeatherSystem, type WeatherVisualState } from "./weather.ts";

const DOWNHILL_SLOPE_RAD = THREE.MathUtils.degToRad(ROAD_CONFIG.slopeDegrees);
const COS_SLOPE = Math.cos(DOWNHILL_SLOPE_RAD);
const SIN_SLOPE = Math.sin(DOWNHILL_SLOPE_RAD);

/**
 * Converts a point in road-slope local space (where Y is perpendicular to the road and
 * -Z points downhill) into Three.js world space rotated by -20 degrees around X.
 */
function slopeToWorld(
	localX: number,
	localY: number,
	localZ: number,
	out: THREE.Vector3,
): THREE.Vector3 {
	const worldY = localY * COS_SLOPE + localZ * SIN_SLOPE;
	const worldZ = -localY * SIN_SLOPE + localZ * COS_SLOPE;
	return out.set(localX, worldY, worldZ);
}

export class SceneRenderer {
	private readonly container: HTMLElement;
	private readonly renderer: THREE.WebGLRenderer;
	private readonly composer: EffectComposer;
	private readonly bloomPass: UnrealBloomPass;
	private readonly scene: THREE.Scene;
	private readonly camera: THREE.PerspectiveCamera;
	private readonly sunLight: THREE.DirectionalLight;
	private readonly fillLight: THREE.DirectionalLight;
	private readonly hemiLight: THREE.HemisphereLight;
	private readonly envMap: THREE.Texture;
	private readonly worldRoot = new THREE.Group();
	private readonly environment = new MountainEnvironment();
	private readonly skater = new SkaterRig();
	private readonly particles = new ParticlePool();
	private readonly weather = new WeatherSystem();
	private lastWeatherState: WeatherVisualState = {
		kind: "clear_sun",
		label: "Sunny",
		sunVisibility: 1,
		cloudCover: 0,
		fogMultiplier: 1,
		roadWetness: 0,
	};

	private readonly obstacleMeshes = new Map<number, THREE.Group>();
	private readonly coinMeshes = new Map<number, THREE.Group>();
	private readonly powerUpMeshes = new Map<number, THREE.Group>();

	private readonly scratchCamPos = new THREE.Vector3();
	private readonly scratchLookAt = new THREE.Vector3();

	private cameraX = 0;
	private cameraLocalY = 5.15;
	private cameraFov = 68;
	private cameraRoll = 0;
	private shakeMagnitude = 0;
	private shakeEnabled = true;
	private shadowsEnabled = true;
	private bloomEnabled = true;
	private windEnabled = true;
	private weatherEffectsEnabled = true;
	private pixelRatioCap = 1.5;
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
		this.renderer.toneMappingExposure = 1.12;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
		this.renderer.setSize(
			container.clientWidth || window.innerWidth,
			container.clientHeight || window.innerHeight,
		);
		this.renderer.domElement.className = "block h-full w-full";
		container.appendChild(this.renderer.domElement);

		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0x2692ff);
		this.scene.fog = new THREE.FogExp2(0xa8d8ff, 0.0022);

		// Procedural alpine sky & sun IBL for realistic PBR reflections
		this.envMap = createAlpineEnvironmentMap(this.renderer);
		this.scene.environment = this.envMap;
		this.scene.environmentIntensity = 0.85;

		const aspect =
			(container.clientWidth || window.innerWidth) /
			Math.max(1, container.clientHeight || window.innerHeight);
		this.camera = new THREE.PerspectiveCamera(66, aspect, 0.2, 340);

		// AAA-style 3-point alpine lighting: sky/snow hemisphere + crisp shadow-casting sun + cool rim fill
		this.hemiLight = new THREE.HemisphereLight(0xd4f0ff, 0x4b5f7a, 0.95);
		this.scene.add(this.hemiLight);

		this.sunLight = new THREE.DirectionalLight(0xfff6e0, 2.35);
		this.sunLight.position.set(24, 42, 16);
		this.sunLight.castShadow = true;
		this.sunLight.shadow.mapSize.set(2048, 2048);
		this.sunLight.shadow.camera.near = 6;
		this.sunLight.shadow.camera.far = 140;
		this.sunLight.shadow.camera.left = -26;
		this.sunLight.shadow.camera.right = 26;
		this.sunLight.shadow.camera.top = 48;
		this.sunLight.shadow.camera.bottom = -38;
		this.sunLight.shadow.bias = -0.0005;
		this.sunLight.shadow.normalBias = 0.035;
		this.sunLight.target.position.set(0, -14, -22);
		this.scene.add(this.sunLight);
		this.scene.add(this.sunLight.target);

		// Subtle cool alpine bounce fill from opposite valley side
		this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
		this.fillLight.position.set(-22, 16, -12);
		this.scene.add(this.fillLight);

		// Non-tilted world backdrop (sky dome, sun, clouds, distant alpine valley peaks)
		this.scene.add(this.environment.backdropRoot);

		// Authentic -30 degree downhill mountain slope: road plunges steeply downward ahead (-Z)
		this.worldRoot.rotation.x = -DOWNHILL_SLOPE_RAD;
		this.scene.add(this.worldRoot);

		this.worldRoot.add(this.environment.root);
		this.worldRoot.add(this.skater.root);
		this.worldRoot.add(this.particles.mesh);
		this.worldRoot.add(this.weather.root);

		// Cinematic HDR post-processing pipeline (selective bloom on sun/water/wet-tarmac glints + ACES OutputPass)
		const initW = Math.max(1, container.clientWidth || window.innerWidth);
		const initH = Math.max(1, container.clientHeight || window.innerHeight);
		this.composer = new EffectComposer(this.renderer);
		this.composer.addPass(new RenderPass(this.scene, this.camera));
		// High-threshold selective bloom so the upper horizon stays sharp and readable
		this.bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.14, 0.28, 1.05);
		this.composer.addPass(this.bloomPass);
		this.composer.addPass(new OutputPass());
	}

	public getWeatherLabel(): string {
		return this.lastWeatherState.label;
	}

	public setQuality(highQuality: boolean): void {
		this.applyGraphicsOptions({
			highQuality,
			graphicsPreset: highQuality ? "high" : "low",
			shadowsEnabled: highQuality,
			bloomEnabled: highQuality,
			windEnabled: true,
			weatherEffectsEnabled: true,
		});
	}

	public applyGraphicsOptions(options: {
		highQuality: boolean;
		graphicsPreset: "low" | "medium" | "high" | "ultra";
		shadowsEnabled: boolean;
		bloomEnabled: boolean;
		windEnabled: boolean;
		weatherEffectsEnabled: boolean;
	}): void {
		this.shadowsEnabled = options.shadowsEnabled;
		this.bloomEnabled = options.bloomEnabled;
		this.windEnabled = options.windEnabled;
		this.weatherEffectsEnabled = options.weatherEffectsEnabled;

		// Optimize pixel ratio per preset for rock-solid 60 FPS across Web, Desktop & Mobile
		this.pixelRatioCap =
			options.graphicsPreset === "ultra"
				? 2
				: options.graphicsPreset === "high"
					? 1.5
					: options.graphicsPreset === "medium"
						? 1.25
						: 1;
		if (!options.highQuality) {
			this.pixelRatioCap = 1;
		}
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));

		this.renderer.shadowMap.enabled = this.shadowsEnabled;
		this.sunLight.castShadow = this.shadowsEnabled;
		const mapSize =
			options.graphicsPreset === "ultra" || options.graphicsPreset === "high" ? 2048 : 1024;
		if (this.sunLight.shadow.mapSize.width !== mapSize) {
			this.sunLight.shadow.mapSize.set(mapSize, mapSize);
			this.sunLight.shadow.map?.dispose();
			this.sunLight.shadow.map = null;
		}
		this.weather.root.visible = this.weatherEffectsEnabled;
		this.resize();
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
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
		this.renderer.setSize(width, height);
		this.composer.setSize(width, height);
		this.bloomPass.resolution.set(width, height);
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
						7,
						3.4,
						2.6,
						0.78,
					);
					break;
				case "jump":
					this.particles.emitBurst(
						event.x,
						event.y + 0.15,
						0.3,
						event.superJump ? 0x2dd4bf : 0xf8fafc,
						event.superJump ? 16 : 9,
						4.2,
						3.9,
						0.92,
					);
					break;
				case "land":
					this.particles.emitBurst(
						event.x,
						event.y + 0.12,
						0.2,
						event.hardSlam ? 0xffbe0b : 0xe2e8f0,
						event.hardSlam ? 16 : 8,
						4.6,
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
		const curvature = getMountainCurvature(player.z);

		this.lastWeatherState = this.weather.update(
			dt,
			this.elapsed,
			player.x,
			snapshot.speed,
			snapshot.biome.id,
		);
		this.environment.update(
			player.z,
			snapshot.seed,
			this.elapsed,
			dt,
			snapshot.speed,
			curvature,
			this.lastWeatherState,
			this.scene,
			this.sunLight,
			this.hemiLight,
			this.windEnabled,
		);
		this.skater.update(player, snapshot.speed, snapshot.activePowerUps, dt, this.elapsed);

		this.syncObstacles(snapshot, curvature);
		this.syncCoins(snapshot, curvature);
		this.syncPowerUps(snapshot, curvature);

		// Ambient speed wind streaks & Turbo exhaust particles
		if (snapshot.mode === "playing" && this.weatherEffectsEnabled) {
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
			if (this.windStreakTimer <= 0 && (speedNorm > 0.18 || player.turboActive)) {
				const side = Math.random() > 0.5 ? 1 : -1;
				this.particles.emitSpeedStreak(
					player.x + side * (5.8 + Math.random() * 2.8),
					player.y + 1.4 + Math.random() * 3.2,
					-38,
					player.turboActive ? 0xfde047 : 0xe0f2fe,
				);
				this.windStreakTimer = player.turboActive
					? 0.04
					: Math.max(0.045, 0.22 - speedNorm * 0.15);
			}
		}

		this.particles.update(dt);
		this.updateCamera(snapshot, curvature, dt);
		if (this.bloomEnabled) {
			this.composer.render();
		} else {
			this.renderer.render(this.scene, this.camera);
		}
	}

	private syncObstacles(snapshot: SimulationSnapshot, curvature: number): void {
		const activeIds = new Set<number>();
		const playerZ = snapshot.player.z;

		for (const obs of snapshot.obstacles) {
			if (obs.cleared) {
				continue;
			}
			activeIds.add(obs.id);
			let mesh = this.obstacleMeshes.get(obs.id);
			if (!mesh) {
				const obsBiomeId = getBiomeForDistance(Math.max(0, obs.z), snapshot.seed).id;
				mesh = createObstacleMesh(obs, obsBiomeId);
				this.obstacleMeshes.set(obs.id, mesh);
				this.worldRoot.add(mesh);
			}
			const threeZ = -(obs.z - playerZ);
			const curve = sampleRoadCurve(threeZ, curvature);
			mesh.position.set(obs.x + curve.offsetX, 0, threeZ);
			mesh.rotation.y = curve.yaw;
		}

		for (const [id, mesh] of this.obstacleMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.obstacleMeshes.delete(id);
			}
		}
	}

	private syncCoins(snapshot: SimulationSnapshot, curvature: number): void {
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
			const threeZ = -(coin.z - playerZ);
			const curve = sampleRoadCurve(threeZ, curvature);
			mesh.position.set(coin.x + curve.offsetX, coin.y + bob, threeZ);
			mesh.rotation.y = this.elapsed * 3.4 + coin.id * 0.3;
		}

		for (const [id, mesh] of this.coinMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.coinMeshes.delete(id);
			}
		}
	}

	private syncPowerUps(snapshot: SimulationSnapshot, curvature: number): void {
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
			const threeZ = -(powerUp.z - playerZ);
			const curve = sampleRoadCurve(threeZ, curvature);
			mesh.position.set(powerUp.x + curve.offsetX, powerUp.y + bob, threeZ);
			mesh.rotation.y = this.elapsed * 2.2;
		}

		for (const [id, mesh] of this.powerUpMeshes.entries()) {
			if (!activeIds.has(id)) {
				this.worldRoot.remove(mesh);
				this.powerUpMeshes.delete(id);
			}
		}
	}

	private updateCamera(snapshot: SimulationSnapshot, curvature: number, dt: number): void {
		const player = snapshot.player;
		const smooth = 1 - Math.exp(-8.5 * dt);

		if (snapshot.mode === "menu") {
			// Cinematic over-the-shoulder vista looking down the -20° alpine highway
			const sway = Math.sin(this.elapsed * 0.42) * 2.8;
			slopeToWorld(sway, 4.3, 6.8, this.scratchCamPos);
			slopeToWorld(sway * 0.2, 0.8, -28, this.scratchLookAt);
			this.camera.position.copy(this.scratchCamPos);
			this.camera.fov = 64;
			this.camera.updateProjectionMatrix();
			this.camera.lookAt(this.scratchLookAt);
			return;
		}

		const targetX = player.x * 0.56;
		const targetLocalY = 5.15 + player.y * 0.72 + (player.turboActive ? 1.45 : 0);
		this.cameraX += (targetX - this.cameraX) * smooth;
		this.cameraLocalY += (targetLocalY - this.cameraLocalY) * smooth;

		// Dynamic FOV widens smoothly with downhill velocity and Turbo Glide
		const speedRatio = Math.max(
			0,
			Math.min(
				1.35,
				(snapshot.speed - PHYSICS_CONFIG.baseSpeed) /
					(PHYSICS_CONFIG.maxSpeed - PHYSICS_CONFIG.baseSpeed),
			),
		);
		const targetFov = 68 + speedRatio * 13 + (player.turboActive ? 7 : 0);
		this.cameraFov += (targetFov - this.cameraFov) * (1 - Math.exp(-5 * dt));
		if (Math.abs(this.camera.fov - this.cameraFov) > 0.05) {
			this.camera.fov = this.cameraFov;
			this.camera.updateProjectionMatrix();
		}

		// Subtle camera banking into both lane carves and winding mountain curves
		const curveBank = -curvature * snapshot.speed * 1.45;
		const targetRoll = Math.max(
			-0.11,
			Math.min(0.11, -player.lateralVelocity * 0.004 + curveBank),
		);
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

		// Place camera high behind the skater looking steeply down the -30° alpine chute
		// and slightly into the upcoming mountain curve so the road winds naturally ahead.
		const localBehindZ = player.turboActive ? 8.3 : 6.65;
		const curveAhead = sampleRoadCurve(-34, curvature);
		slopeToWorld(
			this.cameraX + shakeX,
			this.cameraLocalY + shakeY,
			localBehindZ,
			this.scratchCamPos,
		);
		slopeToWorld(
			player.x * 0.4 + curveAhead.offsetX * 0.45,
			player.y * 0.55 - 0.85,
			-34,
			this.scratchLookAt,
		);

		this.camera.position.copy(this.scratchCamPos);
		this.camera.lookAt(this.scratchLookAt);
		this.camera.rotation.z += this.cameraRoll;
	}

	public dispose(): void {
		this.composer.dispose();
		this.envMap.dispose();
		this.weather.dispose();
		this.particles.dispose();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
