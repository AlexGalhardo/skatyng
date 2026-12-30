import * as THREE from "three";
import { getBiomeBlend } from "../config/biomes.ts";
import { ROAD_CONFIG } from "../config/constants.ts";
import { generateEnvironmentSegment, type ProceduralSegmentLayout } from "./procedural-terrain.ts";
import { createToonMaterial } from "./toon.ts";

const SEGMENT_LENGTH = 24;
const SEGMENT_COUNT = 10;

interface RoadSegment {
	group: THREE.Group;
	dynamicProps: THREE.Group;
	hydratedKey: string;
}

export class MountainEnvironment {
	public readonly root = new THREE.Group();
	private readonly segments: RoadSegment[] = [];
	private readonly backdropGroup = new THREE.Group();
	private readonly clouds: THREE.Group[] = [];
	private readonly sunMesh: THREE.Mesh;

	// Shared biome-reactive materials
	private readonly roadMat = createToonMaterial(0x3b4456);
	private readonly curbPrimaryMat = createToonMaterial(0xff6b35);
	private readonly curbSecondaryMat = createToonMaterial(0xf8fafc);
	private readonly cliffMat = createToonMaterial(0x6f86a8);
	private readonly snowCapMat = createToonMaterial(0xf8fbff);
	private readonly foliagePrimaryMat = createToonMaterial(0x1b998b);
	private readonly foliageSecondaryMat = createToonMaterial(0x2ec4b6);
	private readonly trunkMat = createToonMaterial(0x7c4a2d);
	private readonly cabinWallMat = createToonMaterial(0xc07a45);
	private readonly cabinRoofMat = createToonMaterial(0xe63946);
	private readonly cabinWindowMat = createToonMaterial(0xfff3b0, {
		emissive: 0xffd166,
		emissiveIntensity: 0.65,
	});
	private readonly flagPoleMat = createToonMaterial(0xe2e8f0);
	private readonly flagCyanMat = createToonMaterial(0x06b6d4);
	private readonly flagOrangeMat = createToonMaterial(0xff6b35);
	private readonly rockMat = createToonMaterial(0x64748b);
	private readonly mountainFarMat = new THREE.MeshBasicMaterial({ color: 0x6280a6 });
	private readonly mountainSnowMat = new THREE.MeshBasicMaterial({ color: 0xf8fbff });
	private readonly sunMat = new THREE.MeshBasicMaterial({ color: 0xfff8e1 });

	// Shared reusable geometries for procedural props (zero GPU buffer leaks on infinite wrap)
	private readonly trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.1, 6);
	private readonly pineTier1Geo = new THREE.ConeGeometry(1.35, 2.3, 7);
	private readonly pineTier2Geo = new THREE.ConeGeometry(1.0, 2.0, 7);
	private readonly pineTier3Geo = new THREE.ConeGeometry(0.55, 1.1, 7);
	private readonly cliffConeGeo = new THREE.ConeGeometry(1, 1, 5);
	private readonly rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
	private readonly cabinBaseGeo = new THREE.BoxGeometry(3.4, 2.2, 2.8);
	private readonly cabinRoofGeo = new THREE.ConeGeometry(2.75, 1.7, 4);
	private readonly cabinSnowGeo = new THREE.ConeGeometry(1.65, 0.9, 4);
	private readonly cabinWinGeo = new THREE.BoxGeometry(0.75, 0.75, 0.12);
	private readonly poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6);
	private readonly flagGeo = new THREE.BoxGeometry(1.15, 0.65, 0.08);

	private readonly scratchColorA = new THREE.Color();
	private readonly scratchColorB = new THREE.Color();

	public constructor() {
		for (let i = 0; i < SEGMENT_COUNT; i += 1) {
			const { group, dynamicProps } = this.buildBaseRoadSegment();
			this.root.add(group);
			this.segments.push({ group, dynamicProps, hydratedKey: "" });
		}

		this.sunMesh = new THREE.Mesh(new THREE.CircleGeometry(14, 24), this.sunMat);
		this.sunMesh.position.set(28, 46, -185);
		this.backdropGroup.add(this.sunMesh);

		this.buildDistantPeaks();
		this.buildClouds();
		this.root.add(this.backdropGroup);
	}

	private buildBaseRoadSegment(): { group: THREE.Group; dynamicProps: THREE.Group } {
		const group = new THREE.Group();
		const roadW = ROAD_CONFIG.roadWidth;

		const road = new THREE.Mesh(
			new THREE.BoxGeometry(roadW, 0.3, SEGMENT_LENGTH),
			this.roadMat,
		);
		road.position.set(0, -0.15, 0);
		group.add(road);

		const whiteLineMat = createToonMaterial(0xf8fafc);
		for (const xEdge of [-roadW / 2 + 0.35, roadW / 2 - 0.35]) {
			const edgeLine = new THREE.Mesh(
				new THREE.BoxGeometry(0.18, 0.02, SEGMENT_LENGTH),
				whiteLineMat,
			);
			edgeLine.position.set(xEdge, 0.01, 0);
			group.add(edgeLine);
		}

		const dividerOffset = ROAD_CONFIG.laneWidth / 2;
		for (const xDiv of [-dividerOffset, dividerOffset]) {
			for (let dz = -SEGMENT_LENGTH / 2 + 3; dz < SEGMENT_LENGTH / 2; dz += 6) {
				const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 2.8), whiteLineMat);
				dash.position.set(xDiv, 0.01, dz);
				group.add(dash);
			}
		}

		const railMat = createToonMaterial(0xe2e8f0);
		const postMat = createToonMaterial(0x334155);
		for (const side of [-1, 1] as const) {
			const curbX = side * (roadW / 2 + 0.32);
			for (let k = 0; k < 4; k += 1) {
				const curbMat = k % 2 === 0 ? this.curbPrimaryMat : this.curbSecondaryMat;
				const curb = new THREE.Mesh(
					new THREE.BoxGeometry(0.56, 0.24, SEGMENT_LENGTH / 4 - 0.06),
					curbMat,
				);
				curb.position.set(
					curbX,
					0.08,
					-SEGMENT_LENGTH / 2 + (k + 0.5) * (SEGMENT_LENGTH / 4),
				);
				group.add(curb);
			}

			const railX = side * ROAD_CONFIG.guardrailOffset;
			const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, SEGMENT_LENGTH), railMat);
			rail.position.set(railX, 0.68, 0);
			group.add(rail);

			for (const zPost of [-8, 0, 8]) {
				const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), postMat);
				post.position.set(railX, 0.38, zPost);
				group.add(post);
			}
		}

		// Wide snow/alpine terrain shoulders flanking both sides of the highway
		const shoulderL = new THREE.Mesh(
			new THREE.BoxGeometry(28, 0.4, SEGMENT_LENGTH),
			this.snowCapMat,
		);
		shoulderL.position.set(-roadW / 2 - 14.4, -0.18, 0);
		group.add(shoulderL);

		const shoulderR = new THREE.Mesh(
			new THREE.BoxGeometry(28, 0.4, SEGMENT_LENGTH),
			this.snowCapMat,
		);
		shoulderR.position.set(roadW / 2 + 14.4, -0.18, 0);
		group.add(shoulderR);

		const dynamicProps = new THREE.Group();
		group.add(dynamicProps);
		return { group, dynamicProps };
	}

	private hydrateSegmentProps(target: THREE.Group, layout: ProceduralSegmentLayout): void {
		target.clear();

		for (const cliff of layout.cliffs) {
			const mesh = new THREE.Mesh(this.cliffConeGeo, this.cliffMat);
			mesh.scale.set(cliff.radius, cliff.height, cliff.radius);
			mesh.position.set(cliff.x, cliff.height * 0.42, cliff.z);
			mesh.rotation.y = cliff.rotationY;
			target.add(mesh);

			if (cliff.hasSnowCap) {
				const cap = new THREE.Mesh(this.cliffConeGeo, this.snowCapMat);
				cap.scale.set(cliff.radius * 0.44, cliff.height * 0.38, cliff.radius * 0.44);
				cap.position.set(cliff.x, cliff.height * 0.72, cliff.z);
				cap.rotation.y = cliff.rotationY;
				target.add(cap);
			}
		}

		for (const treeSpec of layout.trees) {
			const tree = new THREE.Group();
			const trunk = new THREE.Mesh(this.trunkGeo, this.trunkMat);
			trunk.position.y = 0.55;
			tree.add(trunk);

			const foliageMat =
				treeSpec.variant === 0 ? this.foliagePrimaryMat : this.foliageSecondaryMat;
			const tier1 = new THREE.Mesh(this.pineTier1Geo, foliageMat);
			tier1.position.y = 2.0;
			const tier2 = new THREE.Mesh(this.pineTier2Geo, foliageMat);
			tier2.position.y = 3.25;
			const tier3 = new THREE.Mesh(this.pineTier3Geo, this.snowCapMat);
			tier3.position.y = 4.25;
			tree.add(tier1, tier2, tier3);

			tree.position.set(treeSpec.x, 0, treeSpec.z);
			tree.scale.setScalar(treeSpec.scale);
			target.add(tree);
		}

		const lm = layout.landmark;
		if (lm.kind === "cabin") {
			const cabin = this.buildAlpineCabin();
			cabin.position.set(lm.x, 0, lm.z);
			cabin.rotation.y = lm.rotationY;
			target.add(cabin);
		} else if (lm.kind === "slalom_flags") {
			const flags = this.buildSlalomFlags(lm.side);
			flags.position.set(lm.side * 6.5, 0, lm.z);
			target.add(flags);
		} else if (lm.kind === "rock_cluster") {
			const cluster = this.buildRockCluster();
			cluster.position.set(lm.x, 0, lm.z);
			cluster.rotation.y = lm.rotationY;
			target.add(cluster);
		}
	}

	private buildAlpineCabin(): THREE.Group {
		const cabin = new THREE.Group();
		const base = new THREE.Mesh(this.cabinBaseGeo, this.cabinWallMat);
		base.position.y = 1.1;
		cabin.add(base);

		const roof = new THREE.Mesh(this.cabinRoofGeo, this.cabinRoofMat);
		roof.rotation.y = Math.PI / 4;
		roof.position.y = 3.0;
		cabin.add(roof);

		const snowRoof = new THREE.Mesh(this.cabinSnowGeo, this.snowCapMat);
		snowRoof.rotation.y = Math.PI / 4;
		snowRoof.position.y = 3.45;
		cabin.add(snowRoof);

		const win = new THREE.Mesh(this.cabinWinGeo, this.cabinWindowMat);
		win.position.set(0, 1.2, 1.41);
		cabin.add(win);
		return cabin;
	}

	private buildSlalomFlags(side: -1 | 1): THREE.Group {
		const group = new THREE.Group();
		for (let i = 0; i < 2; i += 1) {
			const pole = new THREE.Mesh(this.poleGeo, this.flagPoleMat);
			pole.position.set(0, 1.6, i * 4.5 - 2.25);
			const banner = new THREE.Mesh(
				this.flagGeo,
				i % 2 === 0 ? this.flagOrangeMat : this.flagCyanMat,
			);
			banner.position.set(side * 0.56, 2.75, i * 4.5 - 2.25);
			group.add(pole, banner);
		}
		return group;
	}

	private buildRockCluster(): THREE.Group {
		const group = new THREE.Group();
		const main = new THREE.Mesh(this.rockGeo, this.rockMat);
		main.scale.set(1.5, 1.1, 1.3);
		main.position.set(0, 0.7, 0);
		const side = new THREE.Mesh(this.rockGeo, this.rockMat);
		side.scale.set(0.95, 0.8, 0.9);
		side.position.set(1.1, 0.45, 0.6);
		const cap = new THREE.Mesh(this.rockGeo, this.snowCapMat);
		cap.scale.set(1.1, 0.35, 1.0);
		cap.position.set(0, 1.4, 0);
		group.add(main, side, cap);
		return group;
	}

	private buildDistantPeaks(): void {
		const peaks: Array<[number, number, number, number]> = [
			[-72, -165, 34, 62],
			[-36, -178, 38, 76],
			[4, -184, 36, 70],
			[44, -175, 40, 82],
			[82, -164, 32, 58],
		];

		for (const [x, z, radius, height] of peaks) {
			const peak = new THREE.Mesh(
				new THREE.ConeGeometry(radius, height, 6),
				this.mountainFarMat,
			);
			peak.position.set(x, height * 0.34 - 14, z);
			this.backdropGroup.add(peak);

			const snow = new THREE.Mesh(
				new THREE.ConeGeometry(radius * 0.42, height * 0.4, 6),
				this.mountainSnowMat,
			);
			snow.position.set(x, height * 0.64 - 14, z);
			this.backdropGroup.add(snow);
		}
	}

	private buildClouds(): void {
		const cloudMat = new THREE.MeshBasicMaterial({
			color: 0xffffff,
			transparent: true,
			opacity: 0.88,
		});
		const cloudConfigs: Array<[number, number, number, number]> = [
			[-42, 34, -125, 1.4],
			[-8, 42, -145, 1.7],
			[38, 36, -132, 1.3],
			[68, 28, -115, 1.1],
			[-64, 26, -108, 1.2],
		];

		for (const [x, y, z, scale] of cloudConfigs) {
			const cloud = new THREE.Group();
			const p1 = new THREE.Mesh(new THREE.SphereGeometry(4.2, 8, 8), cloudMat);
			const p2 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 8), cloudMat);
			p2.position.set(3.8, -0.6, 0.2);
			const p3 = new THREE.Mesh(new THREE.SphereGeometry(3.0, 8, 8), cloudMat);
			p3.position.set(-3.6, -0.8, -0.2);
			cloud.add(p1, p2, p3);
			cloud.position.set(x, y, z);
			cloud.scale.setScalar(scale);
			this.clouds.push(cloud);
			this.backdropGroup.add(cloud);
		}
	}

	private lerpColor(target: THREE.Color, fromHex: number, toHex: number, t: number): void {
		this.scratchColorA.setHex(fromHex);
		this.scratchColorB.setHex(toHex);
		target.copy(this.scratchColorA).lerp(this.scratchColorB, t);
	}

	public update(
		playerZ: number,
		runSeed: number,
		elapsed: number,
		scene: THREE.Scene,
		sunLight: THREE.DirectionalLight,
		hemiLight: THREE.HemisphereLight,
	): void {
		const baseIndex = Math.floor(playerZ / SEGMENT_LENGTH) - 1;
		for (let i = 0; i < this.segments.length; i += 1) {
			const worldSegIndex = baseIndex + i;
			const slotIndex = ((worldSegIndex % SEGMENT_COUNT) + SEGMENT_COUNT) % SEGMENT_COUNT;
			const seg = this.segments[slotIndex]!;
			const worldSegmentZ = worldSegIndex * SEGMENT_LENGTH + SEGMENT_LENGTH / 2;
			seg.group.position.z = -(worldSegmentZ - playerZ);

			// Procedurally hydrate this segment whenever it enters a new world position or run seed
			const key = `${runSeed}:${worldSegIndex}`;
			if (seg.hydratedKey !== key) {
				seg.hydratedKey = key;
				const layout = generateEnvironmentSegment(runSeed, worldSegIndex);
				this.hydrateSegmentProps(seg.dynamicProps, layout);
			}
		}

		for (let i = 0; i < this.clouds.length; i += 1) {
			const cloud = this.clouds[i]!;
			cloud.position.x += Math.sin(elapsed * 0.25 + i) * 0.015;
		}

		const { current, next, blend } = getBiomeBlend(playerZ);
		this.lerpColor(this.roadMat.color, current.roadHex, next.roadHex, blend);
		this.lerpColor(
			this.curbPrimaryMat.color,
			current.curbPrimaryHex,
			next.curbPrimaryHex,
			blend,
		);
		this.lerpColor(
			this.curbSecondaryMat.color,
			current.curbSecondaryHex,
			next.curbSecondaryHex,
			blend,
		);
		this.lerpColor(this.cliffMat.color, current.cliffHex, next.cliffHex, blend);
		this.lerpColor(this.snowCapMat.color, current.snowCapHex, next.snowCapHex, blend);
		this.lerpColor(
			this.foliagePrimaryMat.color,
			current.foliagePrimaryHex,
			next.foliagePrimaryHex,
			blend,
		);
		this.lerpColor(
			this.foliageSecondaryMat.color,
			current.foliageSecondaryHex,
			next.foliageSecondaryHex,
			blend,
		);
		this.lerpColor(this.mountainFarMat.color, current.cliffHex, next.cliffHex, blend);
		this.lerpColor(this.mountainSnowMat.color, current.snowCapHex, next.snowCapHex, blend);
		this.lerpColor(this.sunMat.color, current.sunHex, next.sunHex, blend);
		this.lerpColor(sunLight.color, current.sunHex, next.sunHex, blend);
		this.lerpColor(hemiLight.color, current.ambientSkyHex, next.ambientSkyHex, blend);
		this.lerpColor(
			hemiLight.groundColor,
			current.ambientGroundHex,
			next.ambientGroundHex,
			blend,
		);

		if (scene.background instanceof THREE.Color) {
			this.lerpColor(scene.background, current.skyTopHex, next.skyTopHex, blend);
		}
		if (scene.fog instanceof THREE.Fog) {
			this.lerpColor(scene.fog.color, current.fogHex, next.fogHex, blend);
		}
	}
}
