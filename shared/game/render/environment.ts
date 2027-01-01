import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { getBiomeBlend, getBiomeForDistance, type BiomeId } from "../config/biomes.ts";
import { ROAD_CONFIG } from "../config/constants.ts";
import {
	createDisplacedRockGeometry,
	createPhysicalMaterial,
	createStandardMaterial,
	getAsphaltTextures,
	getRockTextures,
	getSnowTextures,
	getWaterNormalTexture,
	getWoodTextures,
} from "./pbr-materials.ts";
import { generateEnvironmentSegment, type ProceduralSegmentLayout } from "./procedural-terrain.ts";
import { sampleRoadCurve } from "./road-curve.ts";
import type { WeatherVisualState } from "./weather.ts";

const SEGMENT_LENGTH = 12;
const SEGMENT_COUNT = 20;

interface SwayTarget {
	obj: THREE.Object3D;
	phase: number;
	strength: number;
}

interface RoadSegment {
	group: THREE.Group;
	dynamicProps: THREE.Group;
	floodWaterGroup: THREE.Group;
	swayTargets: SwayTarget[];
	hydratedKey: string;
}

export class MountainEnvironment {
	public readonly root = new THREE.Group();
	public readonly backdropRoot = new THREE.Group();
	private readonly distantPeaksGroup = new THREE.Group();
	private readonly segments: RoadSegment[] = [];
	private readonly clouds: THREE.Group[] = [];
	private readonly sunMesh: THREE.Mesh;
	private readonly sunHaloMesh: THREE.Mesh;
	private readonly skyDomeMat: THREE.ShaderMaterial;
	private readonly atmosphericSky: Sky;
	private readonly skySunPos = new THREE.Vector3();
	private readonly waterNormalTex: THREE.CanvasTexture;

	// Shared biome-reactive PBR materials
	private readonly roadMat: THREE.MeshPhysicalMaterial;
	private readonly curbPrimaryMat: THREE.MeshStandardMaterial;
	private readonly curbSecondaryMat: THREE.MeshStandardMaterial;
	private readonly cliffMat: THREE.MeshStandardMaterial;
	private readonly snowCapMat: THREE.MeshPhysicalMaterial;
	private readonly foliagePrimaryMat: THREE.MeshStandardMaterial;
	private readonly foliageSecondaryMat: THREE.MeshStandardMaterial;
	private readonly trunkMat: THREE.MeshStandardMaterial;
	private readonly cabinWallMat: THREE.MeshStandardMaterial;
	private readonly cabinStoneMat: THREE.MeshStandardMaterial;
	private readonly cabinRoofMat: THREE.MeshStandardMaterial;
	private readonly cabinWindowMat: THREE.MeshStandardMaterial;
	private readonly flagPoleMat: THREE.MeshStandardMaterial;
	private readonly flagCyanMat: THREE.MeshStandardMaterial;
	private readonly flagOrangeMat: THREE.MeshStandardMaterial;
	private readonly rockMat: THREE.MeshStandardMaterial;
	private readonly mountainFarMat: THREE.MeshStandardMaterial;
	private readonly mountainSnowMat: THREE.MeshStandardMaterial;
	private readonly floodWaterMat: THREE.MeshPhysicalMaterial;
	private readonly lilyPadMat: THREE.MeshStandardMaterial;
	private readonly lilyFlowerMat: THREE.MeshStandardMaterial;
	private readonly cactusMat: THREE.MeshStandardMaterial;
	private readonly dryScrubMat: THREE.MeshStandardMaterial;
	private readonly sunMat: THREE.MeshBasicMaterial;
	private readonly sunHaloMat: THREE.MeshBasicMaterial;

	// Shared reusable high-detail geometries for procedural props (zero GPU leaks on infinite wrap)
	private readonly trunkGeo = new THREE.CylinderGeometry(0.14, 0.32, 4.3, 10);
	private readonly branchGeo = new THREE.CylinderGeometry(0.055, 0.13, 1.85, 8);
	private readonly rainforestTrunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 4.4, 10);
	private readonly canopySphereGeo = new THREE.DodecahedronGeometry(1.75, 1);
	private readonly bushGeo = new THREE.DodecahedronGeometry(0.95, 1);
	private readonly reedStemGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.35, 6);
	private readonly lilyPadGeo = new THREE.CylinderGeometry(1.35, 1.35, 0.08, 14);
	private readonly lilyFlowerGeo = new THREE.ConeGeometry(0.26, 0.28, 7);
	private readonly cactusTrunkGeo = new THREE.CylinderGeometry(0.28, 0.34, 3.1, 8);
	private readonly cactusArmGeo = new THREE.CylinderGeometry(0.19, 0.22, 1.35, 8);
	private readonly pineTier1Geo = new THREE.ConeGeometry(1.55, 2.2, 12);
	private readonly pineTier2Geo = new THREE.ConeGeometry(1.25, 2.0, 12);
	private readonly pineTier3Geo = new THREE.ConeGeometry(0.92, 1.7, 12);
	private readonly pineTier4Geo = new THREE.ConeGeometry(0.55, 1.15, 10);
	private readonly cliffRockGeo = createDisplacedRockGeometry(1, 2, 11);
	private readonly rockGeo = createDisplacedRockGeometry(0.9, 2, 23);
	private readonly cabinPlinthGeo = new THREE.BoxGeometry(3.8, 0.55, 3.2);
	private readonly cabinBaseGeo = new THREE.BoxGeometry(3.5, 2.1, 2.9);
	private readonly cabinRoofGeo = new THREE.ConeGeometry(2.95, 1.85, 4);
	private readonly cabinSnowGeo = new THREE.ConeGeometry(1.85, 1.0, 4);
	private readonly cabinChimneyGeo = new THREE.BoxGeometry(0.55, 1.4, 0.55);
	private readonly cabinWinGeo = new THREE.BoxGeometry(0.85, 0.85, 0.14);
	private readonly cabinFrameGeo = new THREE.BoxGeometry(0.95, 0.95, 0.1);
	private readonly poleGeo = new THREE.CylinderGeometry(0.055, 0.065, 3.4, 10);
	private readonly flagGeo = new THREE.BoxGeometry(1.25, 0.68, 0.06);

	private readonly scratchColorA = new THREE.Color();
	private readonly scratchColorB = new THREE.Color();

	public constructor() {
		const asphalt = getAsphaltTextures();
		const snow = getSnowTextures();
		const rock = getRockTextures();
		const wood = getWoodTextures();
		this.waterNormalTex = getWaterNormalTexture();

		this.roadMat = createPhysicalMaterial(0xffffff, {
			map: asphalt.map,
			normalMap: asphalt.normalMap,
			normalScale: new THREE.Vector2(0.85, 0.85),
			roughnessMap: asphalt.roughnessMap,
			roughness: 0.84,
			metalness: 0.08,
			clearcoat: 0,
			clearcoatRoughness: 0.08,
			reflectivity: 0.9,
		});
		this.curbPrimaryMat = createStandardMaterial(0xe85d2a, {
			roughness: 0.58,
			metalness: 0.08,
		});
		this.curbSecondaryMat = createStandardMaterial(0xf1f5f9, {
			roughness: 0.55,
			metalness: 0.05,
		});
		this.cliffMat = createStandardMaterial(0x7c8ea8, {
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(1.4, 1.4),
			roughness: 0.9,
			metalness: 0.04,
			flatShading: false,
		});
		this.snowCapMat = createPhysicalMaterial(0xf6fbff, {
			map: snow.map,
			normalMap: snow.normalMap,
			normalScale: new THREE.Vector2(0.75, 0.75),
			roughness: 0.44,
			metalness: 0.04,
			clearcoat: 0.34,
			clearcoatRoughness: 0.28,
			reflectivity: 0.75,
		});
		this.foliagePrimaryMat = createStandardMaterial(0x1f6e52, {
			roughness: 0.78,
			metalness: 0.02,
			flatShading: false,
		});
		this.foliageSecondaryMat = createStandardMaterial(0x2d8a64, {
			roughness: 0.76,
			metalness: 0.02,
			flatShading: false,
		});
		this.trunkMat = createStandardMaterial(0x6b442a, {
			map: wood.map,
			normalMap: wood.normalMap,
			normalScale: new THREE.Vector2(1.1, 1.1),
			roughness: 0.9,
		});
		this.cabinWallMat = createStandardMaterial(0xb87b4b, {
			map: wood.map,
			normalMap: wood.normalMap,
			normalScale: new THREE.Vector2(0.95, 0.95),
			roughness: 0.8,
		});
		this.cabinStoneMat = createStandardMaterial(0x64748b, {
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(1.15, 1.15),
			roughness: 0.88,
		});
		this.cabinRoofMat = createStandardMaterial(0x9b2c2c, {
			roughness: 0.72,
			metalness: 0.08,
		});
		this.cabinWindowMat = createStandardMaterial(0xffeb99, {
			emissive: 0xffb703,
			emissiveIntensity: 1.1,
			roughness: 0.15,
			metalness: 0.2,
		});
		this.flagPoleMat = createStandardMaterial(0xdbe3ee, {
			roughness: 0.28,
			metalness: 0.82,
		});
		this.flagCyanMat = createStandardMaterial(0x0ea5e9, { roughness: 0.55 });
		this.flagOrangeMat = createStandardMaterial(0xf97316, { roughness: 0.55 });
		this.rockMat = createStandardMaterial(0x68768a, {
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(1.3, 1.3),
			roughness: 0.88,
			flatShading: false,
		});
		this.mountainFarMat = createStandardMaterial(0x627c9e, {
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(0.9, 0.9),
			roughness: 0.9,
			metalness: 0.02,
			flatShading: false,
		});
		this.mountainSnowMat = createStandardMaterial(0xf4f9ff, {
			map: snow.map,
			normalMap: snow.normalMap,
			normalScale: new THREE.Vector2(0.6, 0.6),
			roughness: 0.5,
			metalness: 0.02,
			flatShading: false,
		});
		this.floodWaterMat = createPhysicalMaterial(0x0d6e66, {
			normalMap: this.waterNormalTex,
			normalScale: new THREE.Vector2(0.65, 0.65),
			roughness: 0.07,
			metalness: 0.22,
			clearcoat: 1.0,
			clearcoatRoughness: 0.05,
			reflectivity: 1.0,
			transparent: true,
			opacity: 0.88,
		});
		this.lilyPadMat = createStandardMaterial(0x22c55e, {
			roughness: 0.72,
			metalness: 0.04,
		});
		this.lilyFlowerMat = createStandardMaterial(0xfef3c7, {
			roughness: 0.6,
			emissive: 0xfde68a,
			emissiveIntensity: 0.2,
		});
		this.cactusMat = createStandardMaterial(0x657d28, {
			roughness: 0.85,
			flatShading: true,
		});
		this.dryScrubMat = createStandardMaterial(0xb45309, {
			roughness: 0.92,
			flatShading: true,
		});
		this.sunMat = new THREE.MeshBasicMaterial({
			color: 0xfff8e1,
			transparent: true,
			opacity: 1,
			fog: false,
		});
		this.sunHaloMat = new THREE.MeshBasicMaterial({
			color: 0xffe8a3,
			transparent: true,
			opacity: 0.28,
			fog: false,
			depthWrite: false,
		});

		for (let i = 0; i < SEGMENT_COUNT; i += 1) {
			const { group, dynamicProps, floodWaterGroup } = this.buildBaseRoadSegment();
			this.root.add(group);
			this.segments.push({
				group,
				dynamicProps,
				floodWaterGroup,
				swayTargets: [],
				hydratedKey: "",
			});
		}

		// Procedural sky dome (non-tilted world space)
		this.skyDomeMat = new THREE.ShaderMaterial({
			side: THREE.BackSide,
			depthWrite: false,
			fog: false,
			uniforms: {
				topColor: { value: new THREE.Color(0x2692ff) },
				horizonColor: { value: new THREE.Color(0xa6e3ff) },
				groundColor: { value: new THREE.Color(0x4b6584) },
			},
			vertexShader: `
				varying vec3 vWorldPos;
				void main() {
					vWorldPos = position;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform vec3 topColor;
				uniform vec3 horizonColor;
				uniform vec3 groundColor;
				varying vec3 vWorldPos;
				void main() {
					float h = normalize(vWorldPos).y;
					vec3 col = h >= 0.0
						? mix(horizonColor, topColor, pow(h, 0.58))
						: mix(horizonColor, groundColor, pow(-h, 0.42));
					gl_FragColor = vec4(col, 1.0);
				}
			`,
		});
		const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 28, 18), this.skyDomeMat);
		skyDome.visible = false;
		this.backdropRoot.add(skyDome);

		// Physically based Rayleigh + Mie atmospheric scattering sky (Three.js Sky shader)
		this.atmosphericSky = new Sky();
		this.atmosphericSky.scale.setScalar(540);
		const skyUniforms = this.atmosphericSky.material.uniforms;
		if (skyUniforms["turbidity"]) {
			skyUniforms["turbidity"].value = 2.6;
		}
		if (skyUniforms["rayleigh"]) {
			skyUniforms["rayleigh"].value = 1.6;
		}
		if (skyUniforms["mieCoefficient"]) {
			skyUniforms["mieCoefficient"].value = 0.004;
		}
		if (skyUniforms["mieDirectionalG"]) {
			skyUniforms["mieDirectionalG"].value = 0.82;
		}
		this.skySunPos.setFromSphericalCoords(
			1,
			THREE.MathUtils.degToRad(68),
			THREE.MathUtils.degToRad(165),
		);
		if (skyUniforms["sunPosition"]) {
			(skyUniforms["sunPosition"].value as THREE.Vector3).copy(this.skySunPos);
		}
		this.backdropRoot.add(this.atmosphericSky);

		this.sunMesh = new THREE.Mesh(new THREE.CircleGeometry(13, 32), this.sunMat);
		this.sunMesh.position.set(42, 42, -225);
		this.backdropRoot.add(this.sunMesh);

		this.sunHaloMesh = new THREE.Mesh(new THREE.CircleGeometry(24, 32), this.sunHaloMat);
		this.sunHaloMesh.position.set(42, 42, -226);
		this.backdropRoot.add(this.sunHaloMesh);

		this.backdropRoot.add(this.distantPeaksGroup);
		this.buildDistantPeaks();
		this.buildClouds();
	}

	private buildBaseRoadSegment(): {
		group: THREE.Group;
		dynamicProps: THREE.Group;
		floodWaterGroup: THREE.Group;
	} {
		const group = new THREE.Group();
		const roadW = ROAD_CONFIG.roadWidth;
		const overlapLen = SEGMENT_LENGTH + 0.35;

		// Textured asphalt highway slab (slight overlap prevents gaps on winding curves)
		const road = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.36, overlapLen), this.roadMat);
		road.position.set(0, -0.18, 0);
		road.receiveShadow = true;
		group.add(road);

		// Crisp reflective highway shoulder lines & dashed lane dividers
		const whitePaintMat = createStandardMaterial(0xf8fafc, {
			roughness: 0.48,
			metalness: 0.05,
		});
		const yellowPaintMat = createStandardMaterial(0xfacc15, {
			roughness: 0.48,
			metalness: 0.05,
		});

		for (const xEdge of [-roadW / 2 + 0.55, roadW / 2 - 0.55]) {
			const edgeLine = new THREE.Mesh(
				new THREE.BoxGeometry(0.22, 0.018, overlapLen),
				whitePaintMat,
			);
			edgeLine.position.set(xEdge, 0.009, 0);
			edgeLine.receiveShadow = true;
			group.add(edgeLine);
		}

		// Subtle yellow inner shoulder accent stripe
		for (const xInner of [-roadW / 2 + 0.9, roadW / 2 - 0.9]) {
			const accent = new THREE.Mesh(
				new THREE.BoxGeometry(0.08, 0.016, overlapLen),
				yellowPaintMat,
			);
			accent.position.set(xInner, 0.008, 0);
			accent.receiveShadow = true;
			group.add(accent);
		}

		const dividerOffset = ROAD_CONFIG.laneWidth / 2;
		for (const xDiv of [-dividerOffset, dividerOffset]) {
			for (let dz = -SEGMENT_LENGTH / 2 + 3; dz < SEGMENT_LENGTH / 2; dz += 6) {
				const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.018, 3.0), whitePaintMat);
				dash.position.set(xDiv, 0.009, dz);
				dash.receiveShadow = true;
				group.add(dash);
			}
		}

		// Galvanized steel W-beam highway guardrails + concrete curbs + reflective delineators
		const railMat = createStandardMaterial(0xcbd5e1, {
			roughness: 0.32,
			metalness: 0.78,
		});
		const postMat = createStandardMaterial(0x475569, {
			roughness: 0.45,
			metalness: 0.65,
		});
		const reflectorMat = createStandardMaterial(0xff6b35, {
			emissive: 0xff5500,
			emissiveIntensity: 0.65,
			roughness: 0.2,
		});

		for (const side of [-1, 1] as const) {
			const curbX = side * (roadW / 2 + 0.36);
			for (let k = 0; k < 2; k += 1) {
				const curbMat = k % 2 === 0 ? this.curbPrimaryMat : this.curbSecondaryMat;
				const curb = new THREE.Mesh(
					new THREE.BoxGeometry(0.66, 0.26, SEGMENT_LENGTH / 2 - 0.04),
					curbMat,
				);
				curb.position.set(
					curbX,
					0.09,
					-SEGMENT_LENGTH / 2 + (k + 0.5) * (SEGMENT_LENGTH / 2),
				);
				curb.castShadow = true;
				curb.receiveShadow = true;
				group.add(curb);
			}

			const railX = side * ROAD_CONFIG.guardrailOffset;
			const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, overlapLen), railMat);
			railTop.position.set(railX, 0.8, 0);
			railTop.castShadow = true;
			railTop.receiveShadow = true;
			group.add(railTop);

			const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, overlapLen), railMat);
			railBot.position.set(railX, 0.62, 0);
			railBot.castShadow = true;
			railBot.receiveShadow = true;
			group.add(railBot);

			for (const zPost of [-4, 4]) {
				const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.16), postMat);
				post.position.set(railX + side * 0.06, 0.44, zPost);
				post.castShadow = true;
				post.receiveShadow = true;
				group.add(post);

				const reflector = new THREE.Mesh(
					new THREE.BoxGeometry(0.06, 0.16, 0.12),
					reflectorMat,
				);
				reflector.position.set(railX - side * 0.08, 0.82, zPost);
				group.add(reflector);
			}
		}

		// Wide snow-covered alpine terrain shoulders flanking the highway
		const shoulderWidth = 42;
		const shoulderL = new THREE.Mesh(
			new THREE.BoxGeometry(shoulderWidth, 0.5, overlapLen),
			this.snowCapMat,
		);
		shoulderL.position.set(-roadW / 2 - shoulderWidth / 2 - 0.55, -0.22, 0);
		shoulderL.receiveShadow = true;
		group.add(shoulderL);

		const shoulderR = new THREE.Mesh(
			new THREE.BoxGeometry(shoulderWidth, 0.5, overlapLen),
			this.snowCapMat,
		);
		shoulderR.position.set(roadW / 2 + shoulderWidth / 2 + 0.55, -0.22, 0);
		shoulderR.receiveShadow = true;
		group.add(shoulderR);

		// Raised snowbank berms right outside the guardrails
		for (const side of [-1, 1] as const) {
			const berm = new THREE.Mesh(
				new THREE.CylinderGeometry(0.7, 1.35, overlapLen, 8),
				this.snowCapMat,
			);
			berm.rotation.x = Math.PI / 2;
			berm.scale.set(1.2, 1, 0.65);
			berm.position.set(side * (ROAD_CONFIG.guardrailOffset + 1.15), 0.18, 0);
			berm.receiveShadow = true;
			group.add(berm);
		}

		// Pantanal flooded lakes / shallow water sheets flanking both sides of the highway
		const floodWaterGroup = new THREE.Group();
		const waterGeo = new THREE.PlaneGeometry(shoulderWidth + 8, overlapLen);
		const waterL = new THREE.Mesh(waterGeo, this.floodWaterMat);
		waterL.rotation.x = -Math.PI / 2;
		waterL.position.set(-roadW / 2 - shoulderWidth / 2 - 0.55, 0.14, 0);
		waterL.receiveShadow = true;
		floodWaterGroup.add(waterL);

		const waterR = new THREE.Mesh(waterGeo, this.floodWaterMat);
		waterR.rotation.x = -Math.PI / 2;
		waterR.position.set(roadW / 2 + shoulderWidth / 2 + 0.55, 0.14, 0);
		waterR.receiveShadow = true;
		floodWaterGroup.add(waterR);

		floodWaterGroup.visible = false;
		group.add(floodWaterGroup);

		const dynamicProps = new THREE.Group();
		group.add(dynamicProps);
		return { group, dynamicProps, floodWaterGroup };
	}

	private hydrateSegmentProps(
		target: THREE.Group,
		swayTargets: SwayTarget[],
		layout: ProceduralSegmentLayout,
		biomeId: BiomeId,
	): void {
		target.clear();
		swayTargets.length = 0;

		if (biomeId === "amazon_forest") {
			this.hydrateAmazonProps(target, swayTargets, layout);
			return;
		}
		if (biomeId === "swamp") {
			this.hydratePantanalProps(target, swayTargets, layout);
			return;
		}
		if (biomeId === "drought") {
			this.hydrateSertaoProps(target, swayTargets, layout);
			return;
		}

		// Default: Alpine Snow (Everest mountains, snowy pines, cabins)
		for (const cliff of layout.cliffs) {
			const mesh = new THREE.Mesh(this.cliffRockGeo, this.cliffMat);
			mesh.scale.set(cliff.radius * 0.85, cliff.height * 0.58, cliff.radius * 0.82);
			mesh.position.set(cliff.x, cliff.height * 0.34, cliff.z);
			mesh.rotation.y = cliff.rotationY;
			mesh.receiveShadow = true;
			target.add(mesh);

			if (cliff.hasSnowCap) {
				const cap = new THREE.Mesh(this.cliffRockGeo, this.snowCapMat);
				cap.scale.set(cliff.radius * 0.52, cliff.height * 0.24, cliff.radius * 0.5);
				cap.position.set(cliff.x, cliff.height * 0.72, cliff.z);
				cap.rotation.y = cliff.rotationY + 0.5;
				cap.receiveShadow = true;
				target.add(cap);
			}
		}

		for (const treeSpec of layout.trees) {
			const tree = new THREE.Group();
			// Fixed main trunk anchored vertically in the ground (NEVER sways in the wind)
			const trunk = new THREE.Mesh(this.trunkGeo, this.trunkMat);
			trunk.position.y = 2.15;
			trunk.castShadow = true;
			trunk.receiveShadow = true;
			tree.add(trunk);

			const foliageMat =
				treeSpec.variant === 0 ? this.foliagePrimaryMat : this.foliageSecondaryMat;

			// Separate articulated branch + pine foliage tiers that sway independently around the fixed trunk
			const tierSpecs: Array<[THREE.BufferGeometry, THREE.Material, number, number]> = [
				[this.pineTier1Geo, foliageMat, 2.05, 0.055],
				[this.pineTier2Geo, foliageMat, 3.15, 0.078],
				[this.pineTier3Geo, foliageMat, 4.15, 0.105],
				[this.pineTier4Geo, this.snowCapMat, 4.95, 0.12],
			];
			for (let t = 0; t < tierSpecs.length; t += 1) {
				const [geo, mat, yPos, swayStr] = tierSpecs[t]!;
				const boughPivot = new THREE.Group();
				boughPivot.position.y = yPos - 0.55;

				// Visible wooden side branches under lower foliage tiers
				if (t < 2) {
					for (let b = 0; b < 3; b += 1) {
						const angle = b * ((Math.PI * 2) / 3) + t * 0.9;
						const limb = new THREE.Mesh(this.branchGeo, this.trunkMat);
						limb.scale.set(0.65, 0.55, 0.65);
						limb.position.set(Math.cos(angle) * 0.42, 0.25, Math.sin(angle) * 0.42);
						limb.rotation.z = -Math.cos(angle) * 0.95;
						limb.rotation.x = Math.sin(angle) * 0.95;
						boughPivot.add(limb);
					}
				}

				const bough = new THREE.Mesh(geo, mat);
				bough.position.y = 0.55;
				bough.castShadow = true;
				bough.receiveShadow = true;
				boughPivot.add(bough);
				tree.add(boughPivot);

				swayTargets.push({
					obj: boughPivot,
					phase: treeSpec.x * 0.35 + treeSpec.z * 0.45 + t * 0.65,
					strength: swayStr,
				});
			}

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
			flags.position.set(lm.side * 8.6, 0, lm.z);
			target.add(flags);
		} else if (lm.kind === "rock_cluster") {
			const cluster = this.buildRockCluster();
			cluster.position.set(lm.x, 0, lm.z);
			cluster.rotation.y = lm.rotationY;
			target.add(cluster);
		}
	}

	/**
	 * Amazon Rainforest: fixed thick main trunks with articulated branches & independent swaying leaf canopies — NO mountains!
	 */
	private hydrateAmazonProps(
		target: THREE.Group,
		swayTargets: SwayTarget[],
		layout: ProceduralSegmentLayout,
	): void {
		// Emergent Amazonian canopy trees (fixed main trunk + 3 articulated swaying branch/leaf crowns)
		for (const cliff of layout.cliffs) {
			const giant = new THREE.Group();
			const trunk = new THREE.Mesh(this.rainforestTrunkGeo, this.trunkMat);
			trunk.position.y = 2.8;
			trunk.scale.set(1.3, 1.35, 1.3);
			trunk.castShadow = true;
			giant.add(trunk);

			const crownSpecs: Array<[number, number, number, number, number, THREE.Material]> = [
				[0, 5.2, 0, 2.25, 1.25, this.foliagePrimaryMat],
				[1.65, 4.7, 0.75, 1.7, 1.05, this.foliageSecondaryMat],
				[-1.5, 4.6, -0.65, 1.55, 1.0, this.foliagePrimaryMat],
			];
			for (let c = 0; c < crownSpecs.length; c += 1) {
				const [bx, by, bz, sx, sy, mat] = crownSpecs[c]!;
				const branchPivot = new THREE.Group();
				branchPivot.position.set(0, 4.2, 0);

				// Angled wooden branch limb extending from fixed trunk to leaf cluster
				if (c > 0) {
					const limb = new THREE.Mesh(this.branchGeo, this.trunkMat);
					limb.scale.set(1.3, 1.15, 1.3);
					limb.position.set(bx * 0.48, (by - 4.2) * 0.5, bz * 0.48);
					limb.rotation.z = -bx * 0.45;
					limb.rotation.x = bz * 0.45;
					branchPivot.add(limb);
				}

				const leaves = new THREE.Mesh(this.canopySphereGeo, mat);
				leaves.scale.set(sx, sy, sx * 0.94);
				leaves.position.set(bx, by - 4.2 + 0.75, bz);
				leaves.castShadow = true;
				branchPivot.add(leaves);
				giant.add(branchPivot);

				swayTargets.push({
					obj: branchPivot,
					phase: cliff.x * 0.25 + cliff.z * 0.35 + c * 1.1,
					strength: 0.068 + c * 0.015,
				});
			}

			giant.position.set(cliff.x * 0.82, 0, cliff.z);
			giant.rotation.y = cliff.rotationY;
			target.add(giant);
		}

		// Dense Amazonian tropical trees (fixed trunk + swaying branches/leaves + swaying ground fern)
		for (const treeSpec of layout.trees) {
			const tree = new THREE.Group();
			const trunk = new THREE.Mesh(this.rainforestTrunkGeo, this.trunkMat);
			trunk.position.y = 2.0;
			trunk.scale.set(0.85, 0.92, 0.85);
			trunk.castShadow = true;
			tree.add(trunk);

			const mat = treeSpec.variant === 0 ? this.foliagePrimaryMat : this.foliageSecondaryMat;
			const altMat =
				treeSpec.variant === 0 ? this.foliageSecondaryMat : this.foliagePrimaryMat;

			// Articulated upper branch + broadleaf canopy pivot
			const crownPivot = new THREE.Group();
			crownPivot.position.set(0, 3.4, 0);

			for (let b = 0; b < 3; b += 1) {
				const angle = b * ((Math.PI * 2) / 3) + treeSpec.z * 0.3;
				const limb = new THREE.Mesh(this.branchGeo, this.trunkMat);
				limb.scale.set(0.85, 0.8, 0.85);
				limb.position.set(Math.cos(angle) * 0.52, 0.38, Math.sin(angle) * 0.52);
				limb.rotation.z = -Math.cos(angle) * 0.65;
				limb.rotation.x = Math.sin(angle) * 0.65;
				crownPivot.add(limb);
			}

			const crownMain = new THREE.Mesh(this.canopySphereGeo, mat);
			crownMain.scale.set(1.5, 1.0, 1.45);
			crownMain.position.y = 0.85;
			crownMain.castShadow = true;
			crownPivot.add(crownMain);

			const crownSide = new THREE.Mesh(this.canopySphereGeo, altMat);
			crownSide.scale.set(1.05, 0.82, 1.05);
			crownSide.position.set(0.95, 0.55, 0.55);
			crownPivot.add(crownSide);
			tree.add(crownPivot);

			swayTargets.push({
				obj: crownPivot,
				phase: treeSpec.x * 0.35 + treeSpec.z * 0.45,
				strength: 0.088,
			});

			// Ground lush green fern/bush (fixed stem base, swaying upper foliage)
			const bushPivot = new THREE.Group();
			bushPivot.position.set(-0.6, 0.15, 0.4);
			const bush = new THREE.Mesh(this.bushGeo, altMat);
			bush.scale.set(1.3, 0.72, 1.2);
			bush.position.y = 0.42;
			bushPivot.add(bush);
			tree.add(bushPivot);
			swayTargets.push({
				obj: bushPivot,
				phase: treeSpec.x * 0.5 + treeSpec.z * 0.7 + 1.4,
				strength: 0.095,
			});

			tree.position.set(treeSpec.x, 0, treeSpec.z);
			tree.scale.setScalar(treeSpec.scale * 0.95);
			target.add(tree);
		}
	}

	/**
	 * Pantanal Wetlands: flooded lakes, floating giant lily pads & low swaying green marsh plants — NO mountains!
	 */
	private hydratePantanalProps(
		target: THREE.Group,
		swayTargets: SwayTarget[],
		layout: ProceduralSegmentLayout,
	): void {
		// Floating Pantanal lily pads (vitórias-régias) scattered across the flooded lakes
		for (const cliff of layout.cliffs) {
			const cluster = new THREE.Group();
			for (let k = 0; k < 3; k += 1) {
				const pad = new THREE.Mesh(this.lilyPadGeo, this.lilyPadMat);
				const angle = cliff.rotationY + k * 2.1;
				const dist = k === 0 ? 0 : 2.1 + k * 0.6;
				const padScale = 0.7 + ((k * 37) % 10) * 0.06;
				pad.position.set(Math.cos(angle) * dist, 0.19, Math.sin(angle) * dist);
				pad.scale.set(padScale, 1, padScale);
				cluster.add(pad);

				if (k === 0) {
					const flower = new THREE.Mesh(this.lilyFlowerGeo, this.lilyFlowerMat);
					flower.position.set(0, 0.34, 0);
					cluster.add(flower);
				}
			}
			cluster.position.set(cliff.x * 0.72, 0, cliff.z);
			target.add(cluster);
		}

		// Low green marsh plants, reeds/cattails & aquatic shrubs rising out of the floodwater
		for (const treeSpec of layout.trees) {
			const marsh = new THREE.Group();
			const mat = treeSpec.variant === 0 ? this.foliagePrimaryMat : this.foliageSecondaryMat;

			// Fixed low muddy root clump at waterline
			const rootBase = new THREE.Mesh(this.bushGeo, this.trunkMat);
			rootBase.scale.set(0.85, 0.28, 0.85);
			rootBase.position.y = 0.12;
			marsh.add(rootBase);

			// Swaying leafy marsh shoots & tall green reeds pivoted at the base
			const foliagePivot = new THREE.Group();
			foliagePivot.position.y = 0.16;

			const lowShrub = new THREE.Mesh(this.bushGeo, mat);
			lowShrub.scale.set(1.25, 0.58, 1.2);
			lowShrub.position.y = 0.34;
			lowShrub.castShadow = true;
			foliagePivot.add(lowShrub);

			for (let r = 0; r < 4; r += 1) {
				const reed = new THREE.Mesh(this.reedStemGeo, this.foliageSecondaryMat);
				const a = r * 1.55 + treeSpec.z;
				reed.position.set(Math.cos(a) * 0.65, 0.62, Math.sin(a) * 0.65);
				reed.rotation.z = (r - 1.5) * 0.12;
				foliagePivot.add(reed);
			}
			marsh.add(foliagePivot);

			marsh.position.set(treeSpec.x, 0.08, treeSpec.z);
			marsh.scale.setScalar(treeSpec.scale * 0.85);
			target.add(marsh);
			swayTargets.push({
				obj: foliagePivot,
				phase: treeSpec.x * 0.4 + treeSpec.z * 0.5,
				strength: 0.11,
			});
		}
	}

	/**
	 * Sertão Drought: sun-baked yellow/orange/red/brown mesas, rigid mandacaru cacti & swaying dry caatinga twigs.
	 */
	private hydrateSertaoProps(
		target: THREE.Group,
		swayTargets: SwayTarget[],
		layout: ProceduralSegmentLayout,
	): void {
		// Low flat-topped terracotta / red-brown sandstone mesas (no snow caps)
		for (const cliff of layout.cliffs) {
			const mesa = new THREE.Mesh(this.cliffRockGeo, this.cliffMat);
			mesa.scale.set(cliff.radius * 0.95, cliff.height * 0.28, cliff.radius * 0.9);
			mesa.position.set(cliff.x, cliff.height * 0.14, cliff.z);
			mesa.rotation.y = cliff.rotationY;
			mesa.receiveShadow = true;
			target.add(mesa);
		}

		// Rigid Mandacaru cacti & dry orange-brown caatinga scrub (fixed stump + swaying upper twigs)
		for (const treeSpec of layout.trees) {
			const group = new THREE.Group();
			if (treeSpec.variant === 0) {
				// Mandacaru cactus stays solid and rigid in the wind
				const stem = new THREE.Mesh(this.cactusTrunkGeo, this.cactusMat);
				stem.position.y = 1.55;
				stem.castShadow = true;
				group.add(stem);

				const armL = new THREE.Mesh(this.cactusArmGeo, this.cactusMat);
				armL.position.set(-0.55, 1.85, 0);
				armL.rotation.z = 0.45;
				armL.castShadow = true;
				group.add(armL);

				const armR = new THREE.Mesh(this.cactusArmGeo, this.cactusMat);
				armR.position.set(0.55, 1.45, 0);
				armR.rotation.z = -0.45;
				armR.castShadow = true;
				group.add(armR);
			} else {
				// Fixed woody root stump + swaying dry upper caatinga scrub branches
				const stump = new THREE.Mesh(this.branchGeo, this.trunkMat);
				stump.scale.set(1.1, 0.35, 1.1);
				stump.position.y = 0.25;
				group.add(stump);

				const scrubPivot = new THREE.Group();
				scrubPivot.position.y = 0.35;
				const scrubA = new THREE.Mesh(this.bushGeo, this.dryScrubMat);
				scrubA.scale.set(1.15, 0.68, 1.1);
				scrubA.position.y = 0.35;
				scrubA.castShadow = true;
				scrubPivot.add(scrubA);

				const scrubB = new THREE.Mesh(this.bushGeo, this.foliageSecondaryMat);
				scrubB.scale.set(0.8, 0.52, 0.85);
				scrubB.position.set(0.75, 0.24, 0.35);
				scrubPivot.add(scrubB);
				group.add(scrubPivot);

				swayTargets.push({
					obj: scrubPivot,
					phase: treeSpec.x * 0.3 + treeSpec.z * 0.4,
					strength: 0.08,
				});
			}
			group.position.set(treeSpec.x, 0, treeSpec.z);
			group.scale.setScalar(treeSpec.scale * 0.9);
			target.add(group);
		}

		const lm = layout.landmark;
		if (lm.kind === "rock_cluster") {
			const rock = new THREE.Mesh(this.rockGeo, this.cliffMat);
			rock.scale.set(1.75, 0.95, 1.45);
			rock.position.set(lm.x, 0.55, lm.z);
			rock.rotation.y = lm.rotationY;
			rock.castShadow = true;
			rock.receiveShadow = true;
			target.add(rock);
		}
	}

	private buildAlpineCabin(): THREE.Group {
		const cabin = new THREE.Group();

		const plinth = new THREE.Mesh(this.cabinPlinthGeo, this.cabinStoneMat);
		plinth.position.y = 0.27;
		plinth.castShadow = true;
		plinth.receiveShadow = true;
		cabin.add(plinth);

		const base = new THREE.Mesh(this.cabinBaseGeo, this.cabinWallMat);
		base.position.y = 1.55;
		base.castShadow = true;
		base.receiveShadow = true;
		cabin.add(base);

		const roof = new THREE.Mesh(this.cabinRoofGeo, this.cabinRoofMat);
		roof.rotation.y = Math.PI / 4;
		roof.position.y = 3.45;
		roof.castShadow = true;
		cabin.add(roof);

		const snowRoof = new THREE.Mesh(this.cabinSnowGeo, this.snowCapMat);
		snowRoof.rotation.y = Math.PI / 4;
		snowRoof.position.y = 3.92;
		cabin.add(snowRoof);

		const chimney = new THREE.Mesh(this.cabinChimneyGeo, this.cabinStoneMat);
		chimney.position.set(0.95, 3.85, -0.55);
		chimney.castShadow = true;
		cabin.add(chimney);

		const winFrame = new THREE.Mesh(this.cabinFrameGeo, this.trunkMat);
		winFrame.position.set(0, 1.55, 1.44);
		cabin.add(winFrame);

		const win = new THREE.Mesh(this.cabinWinGeo, this.cabinWindowMat);
		win.position.set(0, 1.55, 1.47);
		cabin.add(win);
		return cabin;
	}

	private buildSlalomFlags(side: -1 | 1): THREE.Group {
		const group = new THREE.Group();
		for (let i = 0; i < 2; i += 1) {
			const pole = new THREE.Mesh(this.poleGeo, this.flagPoleMat);
			pole.position.set(0, 1.7, i * 4.5 - 2.25);
			pole.castShadow = true;
			const banner = new THREE.Mesh(
				this.flagGeo,
				i % 2 === 0 ? this.flagOrangeMat : this.flagCyanMat,
			);
			banner.position.set(side * 0.6, 2.95, i * 4.5 - 2.25);
			banner.castShadow = true;
			group.add(pole, banner);
		}
		return group;
	}

	private buildRockCluster(): THREE.Group {
		const group = new THREE.Group();
		const main = new THREE.Mesh(this.rockGeo, this.rockMat);
		main.scale.set(1.65, 1.15, 1.4);
		main.position.set(0, 0.72, 0);
		main.castShadow = true;
		main.receiveShadow = true;

		const side = new THREE.Mesh(this.rockGeo, this.rockMat);
		side.scale.set(1.05, 0.85, 0.95);
		side.position.set(1.25, 0.48, 0.65);
		side.castShadow = true;
		side.receiveShadow = true;

		const cap = new THREE.Mesh(this.rockGeo, this.snowCapMat);
		cap.scale.set(1.2, 0.35, 1.05);
		cap.position.set(0, 1.48, 0);
		group.add(main, side, cap);
		return group;
	}

	private buildDistantPeaks(): void {
		// Varied craggy alpine mountain ranges across the distant valley below the -30° drop
		const farRidgeGeo = createDisplacedRockGeometry(1, 2, 71);
		const peaks: Array<[number, number, number, number, number, number]> = [
			[-165, -210, 62, 56, -112, 0.4],
			[-102, -226, 66, 68, -118, 1.2],
			[-34, -242, 58, 52, -126, 2.1],
			[24, -244, 60, 56, -128, 0.9],
			[88, -228, 66, 70, -118, 1.8],
			[156, -212, 60, 54, -110, 2.7],
		];

		for (const [x, z, radius, height, baseY, rot] of peaks) {
			const peak = new THREE.Mesh(farRidgeGeo, this.mountainFarMat);
			peak.scale.set(radius, height, radius * 0.72);
			peak.position.set(x, baseY + height * 0.35, z);
			peak.rotation.y = rot;
			this.distantPeaksGroup.add(peak);

			const snow = new THREE.Mesh(farRidgeGeo, this.mountainSnowMat);
			snow.scale.set(radius * 0.62, height * 0.36, radius * 0.46);
			snow.position.set(x, baseY + height * 0.78, z);
			snow.rotation.y = rot + 0.3;
			this.distantPeaksGroup.add(snow);
		}
	}

	private buildClouds(): void {
		const cloudMat = new THREE.MeshStandardMaterial({
			color: 0xffffff,
			roughness: 0.95,
			metalness: 0,
			transparent: true,
			opacity: 0.9,
			fog: false,
		});
		const cloudConfigs: Array<[number, number, number, number]> = [
			[-98, 42, -172, 1.9],
			[-58, 36, -158, 1.75],
			[-18, 48, -186, 2.15],
			[22, 34, -152, 1.6],
			[56, 44, -176, 1.9],
			[94, 30, -155, 1.55],
			[-32, 28, -142, 1.45],
			[74, 52, -195, 2.0],
		];

		for (const [x, y, z, scale] of cloudConfigs) {
			const cloud = new THREE.Group();
			const p1 = new THREE.Mesh(new THREE.SphereGeometry(4.4, 12, 10), cloudMat);
			const p2 = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 10), cloudMat);
			p2.position.set(4.0, -0.5, 0.3);
			const p3 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 10), cloudMat);
			p3.position.set(-3.8, -0.7, -0.2);
			const p4 = new THREE.Mesh(new THREE.SphereGeometry(2.7, 10, 8), cloudMat);
			p4.position.set(1.2, 1.6, -0.4);
			cloud.add(p1, p2, p3, p4);
			cloud.position.set(x, y, z);
			cloud.scale.setScalar(scale);
			this.clouds.push(cloud);
			this.backdropRoot.add(cloud);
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
		dt: number,
		speed: number,
		curvature: number,
		weather: WeatherVisualState,
		scene: THREE.Scene,
		sunLight: THREE.DirectionalLight,
		hemiLight: THREE.HemisphereLight,
		windEnabled = true,
	): void {
		const baseIndex = Math.floor(playerZ / SEGMENT_LENGTH) - 1;
		for (let i = 0; i < this.segments.length; i += 1) {
			const worldSegIndex = baseIndex + i;
			const slotIndex = ((worldSegIndex % SEGMENT_COUNT) + SEGMENT_COUNT) % SEGMENT_COUNT;
			const seg = this.segments[slotIndex]!;
			const worldSegmentZ = worldSegIndex * SEGMENT_LENGTH + SEGMENT_LENGTH / 2;
			const threeZ = -(worldSegmentZ - playerZ);
			const curve = sampleRoadCurve(threeZ, curvature);
			seg.group.position.set(curve.offsetX, 0, threeZ);
			seg.group.rotation.y = curve.yaw;

			const segBiomeId = getBiomeForDistance(Math.max(0, worldSegmentZ), runSeed).id;
			const key = `${runSeed}:${worldSegIndex}:${segBiomeId}`;
			if (seg.hydratedKey !== key) {
				seg.hydratedKey = key;
				const layout = generateEnvironmentSegment(runSeed, worldSegIndex);
				this.hydrateSegmentProps(seg.dynamicProps, seg.swayTargets, layout, segBiomeId);
			}
		}

		// Animate wind blowing ONLY through branches & leaves (main trunks remain fixed in place)
		const windPower = 0.8 + weather.cloudCover * 0.85 + weather.roadWetness * 0.55;
		const windFreq = 2.45 + weather.cloudCover * 0.9;
		for (let i = 0; i < this.segments.length; i += 1) {
			const targets = this.segments[i]!.swayTargets;
			for (let j = 0; j < targets.length; j += 1) {
				const st = targets[j]!;
				if (windEnabled) {
					st.obj.rotation.z =
						Math.sin(elapsed * windFreq + st.phase) * st.strength * windPower;
					st.obj.rotation.x =
						Math.cos(elapsed * (windFreq * 0.72) + st.phase * 1.3) *
						st.strength *
						0.45 *
						windPower;
				} else {
					st.obj.rotation.z = 0;
					st.obj.rotation.x = 0;
				}
			}
		}

		// Slowly rotate the distant alpine horizon as the skater winds around mountain switchbacks
		this.backdropRoot.rotation.y += curvature * speed * dt * 1.35;

		// Continuously drift clouds across the sky with gentle wind speed & wrap-around
		const cloudWindSpeed = 3.2 + weather.cloudCover * 3.5;
		for (let i = 0; i < this.clouds.length; i += 1) {
			const cloud = this.clouds[i]!;
			cloud.position.x += (cloudWindSpeed + (i % 3) * 0.85) * dt;
			cloud.position.y += Math.sin(elapsed * 0.45 + i * 1.1) * 0.008;
			if (cloud.position.x > 125) {
				cloud.position.x = -125;
			}
		}

		const { current, next, blend } = getBiomeBlend(playerZ, runSeed);

		// Smoothly hide/flatten distant mountains in Amazon Rainforest & Pantanal Wetlands
		const mountainFactor =
			current.mountainFactor + (next.mountainFactor - current.mountainFactor) * blend;
		this.distantPeaksGroup.visible = mountainFactor > 0.03;
		this.distantPeaksGroup.scale.y = Math.max(0.05, mountainFactor);

		// Smoothly raise Pantanal floodwater lakes across both road shoulders + animate ripples
		const floodFactor =
			current.floodWaterFactor + (next.floodWaterFactor - current.floodWaterFactor) * blend;
		const showFlood = floodFactor > 0.04;
		const floodY = -0.32 + floodFactor * 0.46;
		this.floodWaterMat.opacity = 0.25 + floodFactor * 0.65;
		if (showFlood) {
			this.waterNormalTex.offset.x = (elapsed * 0.09) % 1;
			this.waterNormalTex.offset.y = (elapsed * 0.14) % 1;
		}
		for (let i = 0; i < this.segments.length; i += 1) {
			const fg = this.segments[i]!.floodWaterGroup;
			fg.visible = showFlood;
			if (showFlood) {
				fg.position.y = floodY - 0.14 + Math.sin(elapsed * 1.8 + i * 0.5) * 0.018;
			}
		}

		// Update physically based Rayleigh + Mie atmospheric sky scattering per biome
		const skyUniforms = this.atmosphericSky.material.uniforms;
		const targetTurbidity =
			current.id === "drought"
				? 9.5
				: current.id === "swamp"
					? 6.2
					: current.id === "amazon_forest"
						? 4.8
						: 2.4;
		const targetRayleigh =
			current.id === "drought" ? 2.8 : current.id === "amazon_forest" ? 1.9 : 1.5;
		const sunElevDeg = current.id === "drought" ? 79 : current.id === "swamp" ? 72 : 67;
		if (skyUniforms["turbidity"]) {
			skyUniforms["turbidity"].value +=
				(targetTurbidity +
					weather.cloudCover * 3.5 -
					Number(skyUniforms["turbidity"].value)) *
				Math.min(1, dt * 1.5);
		}
		if (skyUniforms["rayleigh"]) {
			skyUniforms["rayleigh"].value +=
				(targetRayleigh - Number(skyUniforms["rayleigh"].value)) * Math.min(1, dt * 1.5);
		}
		if (skyUniforms["sunPosition"]) {
			this.skySunPos.setFromSphericalCoords(
				1,
				THREE.MathUtils.degToRad(sunElevDeg),
				THREE.MathUtils.degToRad(164),
			);
			(skyUniforms["sunPosition"].value as THREE.Vector3).copy(this.skySunPos);
		}

		// Subtle biome tint on textured asphalt + realistic glossy wet clearcoat sheen during rain
		this.lerpColor(this.scratchColorA, current.roadHex, next.roadHex, blend);
		this.roadMat.color.setHex(0xd8dfe8).lerp(this.scratchColorA, 0.28);
		this.roadMat.roughness = 0.84 - weather.roadWetness * 0.64;
		this.roadMat.metalness = 0.08 + weather.roadWetness * 0.22;
		this.roadMat.clearcoat = weather.roadWetness * 0.92;
		this.roadMat.clearcoatRoughness = 0.08 + (1 - weather.roadWetness) * 0.2;

		// Dynamic sun visibility (sun peeks through and hides behind clouds/storms)
		this.sunMat.opacity = weather.sunVisibility * 0.85;
		this.sunHaloMat.opacity = weather.sunVisibility * 0.14;
		this.sunMesh.visible = weather.sunVisibility > 0.04;
		this.sunHaloMesh.visible = weather.sunVisibility > 0.04;
		sunLight.intensity = 0.85 + weather.sunVisibility * 1.55;
		hemiLight.intensity = 0.72 + (1 - weather.cloudCover * 0.25) * 0.28;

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
		this.lerpColor(this.sunHaloMat.color, current.sunHex, next.sunHex, blend);
		this.lerpColor(sunLight.color, current.sunHex, next.sunHex, blend);
		this.lerpColor(hemiLight.color, current.ambientSkyHex, next.ambientSkyHex, blend);
		this.lerpColor(
			hemiLight.groundColor,
			current.ambientGroundHex,
			next.ambientGroundHex,
			blend,
		);

		this.lerpColor(
			this.skyDomeMat.uniforms["topColor"]!.value as THREE.Color,
			current.skyTopHex,
			next.skyTopHex,
			blend,
		);
		this.lerpColor(
			this.skyDomeMat.uniforms["horizonColor"]!.value as THREE.Color,
			current.skyHorizonHex,
			next.skyHorizonHex,
			blend,
		);
		this.lerpColor(
			this.skyDomeMat.uniforms["groundColor"]!.value as THREE.Color,
			current.ambientGroundHex,
			next.ambientGroundHex,
			blend,
		);

		if (scene.background instanceof THREE.Color) {
			this.lerpColor(scene.background, current.skyTopHex, next.skyTopHex, blend);
		}
		if (scene.fog instanceof THREE.FogExp2) {
			this.lerpColor(scene.fog.color, current.fogHex, next.fogHex, blend);
			// Subtle atmospheric depth that keeps the upcoming highway and obstacles crystal clear
			scene.fog.density = 0.0022 * (1 + (weather.fogMultiplier - 1) * 0.45);
		} else if (scene.fog instanceof THREE.Fog) {
			this.lerpColor(scene.fog.color, current.fogHex, next.fogHex, blend);
		}
	}
}
