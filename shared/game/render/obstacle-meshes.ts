import * as THREE from "three";
import type { BiomeId } from "../config/biomes.ts";
import { OBSTACLE_SPECS } from "../config/constants.ts";
import type { ObstacleEntity, PowerUpKind } from "../simulation/types.ts";
import {
	createContactShadow,
	createDisplacedRockGeometry,
	createPhysicalMaterial,
	createStandardMaterial,
	enableShadows,
	getHazardStripeTexture,
	getRockTextures,
	getSnowTextures,
	getWoodTextures,
} from "./pbr-materials.ts";

const VAN_PALETTE = [0x0284c7, 0xdc2626, 0x2563eb, 0xd97706] as const;

let rampGeometryCache: THREE.ExtrudeGeometry | null = null;
let boulderGeoMainCache: THREE.BufferGeometry | null = null;
let boulderGeoSideCache: THREE.BufferGeometry | null = null;

function getRampGeometry(): THREE.ExtrudeGeometry {
	if (rampGeometryCache) {
		return rampGeometryCache;
	}
	const spec = OBSTACLE_SPECS.ramp;
	const halfLen = spec.length / 2;
	const shape = new THREE.Shape();
	// In 2D (x, y) before rotateY(+PI/2): x' = z, z' = -x.
	// So x = -halfLen -> z' = +halfLen (NEAR skater, LOW entry y = 0).
	// And x = +halfLen -> z' = -halfLen (FAR ahead, flush against van roof y = spec.height).
	shape.moveTo(-halfLen, 0);
	shape.lineTo(halfLen, 0);
	shape.lineTo(halfLen, spec.height);
	shape.lineTo(halfLen - 0.45, spec.height);
	shape.lineTo(-halfLen, 0.06);
	shape.closePath();

	const geo = new THREE.ExtrudeGeometry(shape, {
		depth: spec.width,
		bevelEnabled: false,
	});
	geo.translate(0, 0, -spec.width / 2);
	geo.rotateY(Math.PI / 2);
	rampGeometryCache = geo;
	return geo;
}

function getBoulderGeometries(): [THREE.BufferGeometry, THREE.BufferGeometry] {
	if (!boulderGeoMainCache) {
		boulderGeoMainCache = createDisplacedRockGeometry(1.18, 2, 5);
	}
	if (!boulderGeoSideCache) {
		boulderGeoSideCache = createDisplacedRockGeometry(0.66, 2, 13);
	}
	return [boulderGeoMainCache, boulderGeoSideCache];
}

export function createObstacleMesh(
	obstacle: ObstacleEntity,
	biomeId: BiomeId = "alpine_summit",
): THREE.Group {
	if (biomeId === "amazon_forest" || biomeId === "swamp" || biomeId === "drought") {
		const themed = createBiomeObstacleMesh(obstacle, biomeId);
		enableShadows(themed, true, true);
		return themed;
	}

	const group = new THREE.Group();

	switch (obstacle.kind) {
		case "barrier_low": {
			const spec = OBSTACLE_SPECS.barrier_low;
			group.add(createContactShadow(spec.width * 1.04, 1.15, 0.28));

			const steelMat = createStandardMaterial(0x1e293b, {
				roughness: 0.42,
				metalness: 0.72,
			});
			const hazardMat = createStandardMaterial(0xffffff, {
				map: getHazardStripeTexture(),
				roughness: 0.35,
				metalness: 0.15,
			});
			const beaconMat = createStandardMaterial(0xff3b30, {
				emissive: 0xff2a1f,
				emissiveIntensity: 1.1,
				roughness: 0.15,
				metalness: 0.1,
			});

			for (const xPos of [-spec.width * 0.38, spec.width * 0.38]) {
				// Steel A-frame legs
				const legFront = new THREE.Mesh(
					new THREE.BoxGeometry(0.14, spec.height, 0.12),
					steelMat,
				);
				legFront.position.set(xPos, spec.height / 2, 0.16);
				legFront.rotation.x = -0.18;
				group.add(legFront);

				const legBack = new THREE.Mesh(
					new THREE.BoxGeometry(0.14, spec.height, 0.12),
					steelMat,
				);
				legBack.position.set(xPos, spec.height / 2, -0.16);
				legBack.rotation.x = 0.18;
				group.add(legBack);

				const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.64), steelMat);
				foot.position.set(xPos, 0.04, 0);
				group.add(foot);

				const beacon = new THREE.Mesh(
					new THREE.CylinderGeometry(0.1, 0.12, 0.16, 14),
					beaconMat,
				);
				beacon.position.set(xPos, spec.height + 0.08, 0);
				group.add(beacon);
			}

			const board = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.52, 0.18), hazardMat);
			board.position.set(0, 0.78, 0);
			group.add(board);

			const lowerRail = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width * 0.92, 0.12, 0.12),
				steelMat,
			);
			lowerRail.position.set(0, 0.34, 0);
			group.add(lowerRail);
			break;
		}

		case "overhead_sign": {
			const spec = OBSTACLE_SPECS.overhead_sign;
			const wood = getWoodTextures();
			const snow = getSnowTextures();
			const woodMat = createStandardMaterial(0x9a5f37, {
				map: wood.map,
				bumpMap: wood.bumpMap,
				bumpScale: 0.06,
				roughness: 0.85,
			});
			const steelMat = createStandardMaterial(0x334155, {
				roughness: 0.38,
				metalness: 0.75,
			});
			const redMat = createStandardMaterial(0xdc2626, {
				roughness: 0.35,
				metalness: 0.15,
			});
			const whiteMat = createStandardMaterial(0xf8fafc, {
				roughness: 0.35,
				metalness: 0.05,
			});
			const snowMat = createStandardMaterial(0xf4f9ff, {
				map: snow.map,
				roughness: 0.5,
			});

			const postOffset = spec.width / 2 - 0.12;
			for (const xPos of [-postOffset, postOffset]) {
				const post = new THREE.Mesh(
					new THREE.CylinderGeometry(0.12, 0.14, 3.35, 12),
					woodMat,
				);
				post.position.set(xPos, 1.675, 0);
				group.add(post);

				const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.48), steelMat);
				base.position.set(xPos, 0.14, 0);
				group.add(base);
			}

			// Overhead red alpine gate banner leaving clear duck gap underneath (bottomY = 1.24)
			const sign = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 1.18, 0.32), redMat);
			sign.position.set(0, 2.02, 0);
			group.add(sign);

			const innerBanner = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.36, 0.7, 0.36),
				whiteMat,
			);
			innerBanner.position.set(0, 2.02, 0);
			group.add(innerBanner);

			for (const xOff of [-0.78, 0, 0.78]) {
				const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 4), redMat);
				arrow.rotation.z = Math.PI;
				arrow.rotation.y = Math.PI / 4;
				arrow.position.set(xOff, 2.0, 0.2);
				group.add(arrow);
			}

			// Timber gable roof with snow cap
			const roof = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.42, 0.18, 0.68),
				woodMat,
			);
			roof.position.set(0, 2.7, 0);
			group.add(roof);

			const roofSnow = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.32, 0.12, 0.56),
				snowMat,
			);
			roofSnow.position.set(0, 2.84, 0);
			group.add(roofSnow);
			break;
		}

		case "van": {
			const spec = OBSTACLE_SPECS.van;
			group.add(createContactShadow(spec.width * 1.1, spec.length * 1.02, 0.34));

			const bodyColor = VAN_PALETTE[obstacle.colorVariant % VAN_PALETTE.length]!;
			const bodyMat = createPhysicalMaterial(bodyColor, {
				roughness: 0.22,
				metalness: 0.28,
				clearcoat: 0.92,
				clearcoatRoughness: 0.1,
			});
			const roofMat = createPhysicalMaterial(0xf8fafc, {
				roughness: 0.26,
				metalness: 0.12,
				clearcoat: 0.8,
			});
			const glassMat = createPhysicalMaterial(0x0f172a, {
				roughness: 0.08,
				metalness: 0.82,
				clearcoat: 1.0,
			});
			const trimMat = createStandardMaterial(0x1e293b, {
				roughness: 0.65,
				metalness: 0.2,
			});
			const chromeMat = createStandardMaterial(0xe2e8f0, {
				roughness: 0.18,
				metalness: 0.92,
			});
			const tireMat = createStandardMaterial(0x111827, { roughness: 0.88, metalness: 0.05 });
			const rimMat = createStandardMaterial(0xdbe3ee, { roughness: 0.22, metalness: 0.88 });
			const tailLightMat = createStandardMaterial(0xff2a20, {
				emissive: 0xff2a20,
				emissiveIntensity: 1.25,
				roughness: 0.15,
			});
			const rackMat = createStandardMaterial(0x334155, {
				roughness: 0.35,
				metalness: 0.8,
			});

			// Sculpted lower body
			const lower = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width, 1.12, spec.length),
				bodyMat,
			);
			lower.position.set(0, 0.88, 0);
			group.add(lower);

			// Upper cabin + crisp white rideable roof
			const upper = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.16, 0.92, spec.length - 0.45),
				roofMat,
			);
			upper.position.set(0, 1.84, 0.04);
			group.add(upper);

			// Roof traction deck pad (visually signals rideable roof!)
			const roofPad = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.42, 0.08, spec.length - 0.75),
				createStandardMaterial(0xf59e0b, { roughness: 0.65, metalness: 0.1 }),
			);
			roofPad.position.set(0, spec.height - 0.02, 0.04);
			group.add(roofPad);

			// Side roof rack rails
			for (const xSide of [-spec.width / 2 + 0.16, spec.width / 2 - 0.16]) {
				const rail = new THREE.Mesh(
					new THREE.CylinderGeometry(0.035, 0.035, spec.length - 0.9, 8),
					rackMat,
				);
				rail.rotation.x = Math.PI / 2;
				rail.position.set(xSide, spec.height + 0.04, 0.04);
				group.add(rail);
			}

			// Metallic side accent trim
			const belt = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.03, 0.14, spec.length + 0.02),
				chromeMat,
			);
			belt.position.set(0, 1.24, 0);
			group.add(belt);

			// Reflective rear & side windows
			const rearWindow = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.44, 0.58, 0.08),
				glassMat,
			);
			rearWindow.position.set(0, 1.84, spec.length / 2 - 0.18);
			group.add(rearWindow);

			const sideWindows = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.08, 0.54, spec.length - 1.25),
				glassMat,
			);
			sideWindows.position.set(0, 1.84, 0.04);
			group.add(sideWindows);

			// Rear bumper, license plate, and LED brake lights facing approaching skater (+Z)
			const bumper = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.08, 0.24, 0.26),
				trimMat,
			);
			bumper.position.set(0, 0.42, spec.length / 2 + 0.04);
			group.add(bumper);

			const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.04), roofMat);
			plate.position.set(0, 0.72, spec.length / 2 + 0.02);
			group.add(plate);

			for (const xPos of [-spec.width * 0.34, spec.width * 0.34]) {
				const light = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.1), tailLightMat);
				light.position.set(xPos, 0.92, spec.length / 2 + 0.02);
				group.add(light);
			}

			// Side mirrors
			for (const xSide of [-spec.width / 2 - 0.14, spec.width / 2 + 0.14]) {
				const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.14), trimMat);
				mirror.position.set(xSide, 1.56, -spec.length / 2 + 1.15);
				group.add(mirror);
			}

			// 4 detailed wheels with alloy rims
			const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 20);
			tireGeo.rotateZ(Math.PI / 2);
			const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.32, 14);
			hubGeo.rotateZ(Math.PI / 2);

			for (const zPos of [-2.15, 2.15]) {
				for (const xPos of [-spec.width / 2, spec.width / 2]) {
					const tire = new THREE.Mesh(tireGeo, tireMat);
					tire.position.set(xPos, 0.45, zPos);
					group.add(tire);

					const hub = new THREE.Mesh(hubGeo, rimMat);
					hub.position.set(xPos, 0.45, zPos);
					group.add(hub);
				}
			}
			break;
		}

		case "ramp": {
			const spec = OBSTACLE_SPECS.ramp;
			const wood = getWoodTextures();
			const rampDeckMat = createStandardMaterial(0x1e293b, {
				roughness: 0.68,
				metalness: 0.2,
			});
			const sideFrameMat = createStandardMaterial(0x854d0e, {
				map: wood.map,
				bumpMap: wood.bumpMap,
				bumpScale: 0.05,
				roughness: 0.78,
			});
			const neonLimeMat = createStandardMaterial(0xa3e635, {
				emissive: 0x84cc16,
				emissiveIntensity: 0.95,
				roughness: 0.25,
			});
			const chevronMat = createStandardMaterial(0xfacc15, {
				emissive: 0xf59e0b,
				emissiveIntensity: 1.15,
				roughness: 0.2,
			});
			const steelMat = createStandardMaterial(0x475569, {
				roughness: 0.35,
				metalness: 0.82,
			});

			// Correctly oriented wedge: low entry at +Z (near skater), high top lip at -Z (flush to van roof)
			const wedge = new THREE.Mesh(getRampGeometry(), rampDeckMat);
			group.add(wedge);

			// Bright side safety rails + glowing neon-lime edge trim so the ramp reads unmistakably from far away
			const runLen = spec.length - 0.45;
			const slopeLen = Math.hypot(runLen, spec.height);
			const slopeAngle = Math.atan2(spec.height, runLen);
			const slopeCenterZ = 0.225;

			for (const xSide of [-spec.width / 2 - 0.04, spec.width / 2 + 0.04]) {
				const sideRail = new THREE.Mesh(
					new THREE.BoxGeometry(0.14, 0.22, slopeLen),
					neonLimeMat,
				);
				sideRail.position.set(xSide, spec.height / 2 + 0.08, slopeCenterZ);
				sideRail.rotation.x = slopeAngle;
				group.add(sideRail);

				// Vertical support struts under the high end of the ramp
				const rearPost = new THREE.Mesh(
					new THREE.BoxGeometry(0.16, spec.height, 0.16),
					sideFrameMat,
				);
				rearPost.position.set(xSide, spec.height / 2, -spec.length / 2 + 0.2);
				group.add(rearPost);

				const midPost = new THREE.Mesh(
					new THREE.BoxGeometry(0.14, spec.height * 0.52, 0.14),
					steelMat,
				);
				midPost.position.set(xSide, spec.height * 0.26, 0.1);
				group.add(midPost);
			}

			// Glowing top launch lip flush with the van roof height
			const topLip = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.08, 0.08, 0.46),
				neonLimeMat,
			);
			topLip.position.set(0, spec.height + 0.01, -spec.length / 2 + 0.23);
			group.add(topLip);

			// Bold glowing upward arrow chevrons along the ramp incline
			for (const t of [0.22, 0.5, 0.78]) {
				const yPos = 0.06 + (spec.height - 0.06) * t + 0.04;
				const zPos = spec.length / 2 - runLen * t;
				const leftArm = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width * 0.34, 0.05, 0.22),
					chevronMat,
				);
				leftArm.position.set(-spec.width * 0.14, yPos, zPos);
				leftArm.rotation.x = slopeAngle;
				leftArm.rotation.y = 0.42;
				group.add(leftArm);

				const rightArm = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width * 0.34, 0.05, 0.22),
					chevronMat,
				);
				rightArm.position.set(spec.width * 0.14, yPos, zPos);
				rightArm.rotation.x = slopeAngle;
				rightArm.rotation.y = -0.42;
				group.add(rightArm);
			}
			break;
		}

		case "boulder": {
			const spec = OBSTACLE_SPECS.boulder;
			group.add(createContactShadow(spec.width * 1.12, spec.length * 1.12, 0.32));

			const rock = getRockTextures();
			const snow = getSnowTextures();
			const rockMat = createStandardMaterial(0x64748b, {
				map: rock.map,
				bumpMap: rock.bumpMap,
				bumpScale: 0.16,
				roughness: 0.9,
				flatShading: true,
			});
			const darkRockMat = createStandardMaterial(0x475569, {
				map: rock.map,
				bumpMap: rock.bumpMap,
				bumpScale: 0.14,
				roughness: 0.92,
				flatShading: true,
			});
			const snowMat = createStandardMaterial(0xf8fbff, {
				map: snow.map,
				roughness: 0.48,
			});
			const coneMat = createStandardMaterial(0xf97316, { roughness: 0.4 });
			const coneBandMat = createStandardMaterial(0xf8fafc, {
				emissive: 0xffffff,
				emissiveIntensity: 0.3,
				roughness: 0.25,
			});

			const [mainGeo, sideGeo] = getBoulderGeometries();
			const mainRock = new THREE.Mesh(mainGeo, rockMat);
			mainRock.scale.set(1.02, 1.04, 0.96);
			mainRock.position.set(0, 1.02, 0);
			mainRock.rotation.set(0.3, obstacle.colorVariant * 0.9, 0.2);
			group.add(mainRock);

			const sideRock = new THREE.Mesh(sideGeo, darkRockMat);
			sideRock.position.set(0.68, 0.54, 0.38);
			group.add(sideRock);

			const snowCap = new THREE.Mesh(sideGeo, snowMat);
			snowCap.scale.set(1.35, 0.48, 1.18);
			snowCap.position.set(-0.08, 1.82, -0.04);
			group.add(snowCap);

			// Reflective highway traffic cone in front
			const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 14), coneMat);
			cone.position.set(-0.74, 0.31, 0.8);
			group.add(cone);

			const coneBand = new THREE.Mesh(
				new THREE.CylinderGeometry(0.11, 0.15, 0.14, 14),
				coneBandMat,
			);
			coneBand.position.set(-0.74, 0.38, 0.8);
			group.add(coneBand);
			break;
		}
	}

	enableShadows(group, true, true);
	return group;
}

const sharedCoinOuterGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.14, 24);
sharedCoinOuterGeo.rotateX(Math.PI / 2);
const sharedCoinInnerGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.17, 18);
sharedCoinInnerGeo.rotateX(Math.PI / 2);
const sharedCoinOuterMat = createStandardMaterial(0xfbbf24, {
	metalness: 0.88,
	roughness: 0.2,
	emissive: 0xd97706,
	emissiveIntensity: 0.25,
});
const sharedCoinInnerMat = createStandardMaterial(0xfef08a, {
	metalness: 0.75,
	roughness: 0.18,
	emissive: 0xfacc15,
	emissiveIntensity: 0.35,
});

export function createCoinMesh(): THREE.Group {
	const group = new THREE.Group();
	group.add(new THREE.Mesh(sharedCoinOuterGeo, sharedCoinOuterMat));
	group.add(new THREE.Mesh(sharedCoinInnerGeo, sharedCoinInnerMat));
	return group;
}

const POWERUP_COLORS: Record<PowerUpKind, number> = {
	magnet: 0xf43f5e,
	multiplier: 0xfacc15,
	springs: 0x2dd4bf,
	shield: 0x38bdf8,
	turbo: 0xff6b00,
};

export function createPowerUpMesh(kind: PowerUpKind): THREE.Group {
	const group = new THREE.Group();
	const primaryColor = POWERUP_COLORS[kind];

	const ring = new THREE.Mesh(
		new THREE.TorusGeometry(0.72, 0.085, 14, 28),
		createStandardMaterial(primaryColor, {
			metalness: 0.65,
			roughness: 0.2,
			emissive: primaryColor,
			emissiveIntensity: 0.65,
		}),
	);
	group.add(ring);

	const coreMat = createStandardMaterial(primaryColor, {
		metalness: 0.55,
		roughness: 0.22,
		emissive: primaryColor,
		emissiveIntensity: 0.45,
	});
	const whiteMat = createStandardMaterial(0xffffff, {
		metalness: 0.4,
		roughness: 0.2,
	});

	switch (kind) {
		case "magnet": {
			const arc = new THREE.Mesh(
				new THREE.TorusGeometry(0.32, 0.1, 12, 20, Math.PI),
				coreMat,
			);
			arc.position.y = 0.08;
			const leftTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), whiteMat);
			leftTip.position.set(-0.32, -0.08, 0);
			const rightTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), whiteMat);
			rightTip.position.set(0.32, -0.08, 0);
			group.add(arc, leftTip, rightTip);
			break;
		}
		case "multiplier": {
			const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), coreMat);
			const inner = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), whiteMat);
			inner.rotation.set(0.7, 0.7, 0);
			group.add(star, inner);
			break;
		}
		case "springs": {
			const spring = new THREE.Mesh(
				new THREE.CylinderGeometry(0.24, 0.24, 0.56, 14),
				coreMat,
			);
			const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.34), whiteMat);
			capTop.position.y = 0.29;
			const capBot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.34), whiteMat);
			capBot.position.y = -0.29;
			group.add(spring, capTop, capBot);
			break;
		}
		case "shield": {
			const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), coreMat);
			const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 10, 18), whiteMat);
			group.add(gem, band);
			break;
		}
		case "turbo": {
			const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.78, 12), coreMat);
			cone.rotation.z = -Math.PI / 6;
			const fin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.14), whiteMat);
			fin.position.set(-0.08, -0.2, 0);
			group.add(cone, fin);
			break;
		}
	}

	return group;
}

function createBiomeObstacleMesh(
	obstacle: ObstacleEntity,
	biomeId: "amazon_forest" | "swamp" | "drought",
): THREE.Group {
	const group = new THREE.Group();
	const wood = getWoodTextures();
	const rock = getRockTextures();

	const barkMat = createStandardMaterial(
		biomeId === "drought" ? 0x7c4a21 : biomeId === "swamp" ? 0x4a3b2c : 0x5c3a21,
		{
			map: wood.map,
			normalMap: wood.normalMap,
			normalScale: new THREE.Vector2(1.2, 1.2),
			roughness: biomeId === "swamp" ? 0.56 : 0.88,
		},
	);
	const mossMat = createStandardMaterial(
		biomeId === "drought" ? 0xd97706 : biomeId === "swamp" ? 0x65a30d : 0x22c55e,
		{
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(0.75, 0.75),
			roughness: 0.78,
			flatShading: false,
		},
	);
	const darkLeafMat = createStandardMaterial(
		biomeId === "drought" ? 0x92400e : biomeId === "swamp" ? 0x2d6a4f : 0x15803d,
		{
			roughness: 0.8,
			flatShading: false,
		},
	);
	const rockPrimaryMat = createStandardMaterial(
		biomeId === "drought" ? 0xb45309 : biomeId === "swamp" ? 0x4b5548 : 0x475569,
		{
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(1.35, 1.35),
			roughness: 0.88,
			flatShading: false,
		},
	);
	const rockAccentMat = createStandardMaterial(
		biomeId === "drought" ? 0x9a3412 : biomeId === "swamp" ? 0x364135 : 0x334155,
		{
			map: rock.map,
			normalMap: rock.normalMap,
			normalScale: new THREE.Vector2(1.25, 1.25),
			roughness: 0.9,
			flatShading: false,
		},
	);

	switch (obstacle.kind) {
		case "barrier_low": {
			const spec = OBSTACLE_SPECS.barrier_low;
			group.add(createContactShadow(spec.width * 1.05, 1.2, 0.3));

			// Fallen tree trunk lying across the lane (dry caatinga log in Sertão, mossy log in Amazon/Pantanal)
			const logGeo = new THREE.CylinderGeometry(0.42, 0.48, spec.width * 1.02, 12);
			logGeo.rotateZ(Math.PI / 2);
			const log = new THREE.Mesh(logGeo, barkMat);
			log.position.set(0, 0.52, 0);
			group.add(log);

			for (const xPos of [-spec.width * 0.38, spec.width * 0.38]) {
				const prop = new THREE.Mesh(
					new THREE.DodecahedronGeometry(0.32, 0),
					biomeId === "drought" ? rockPrimaryMat : darkLeafMat,
				);
				prop.position.set(xPos, 0.28, 0.16);
				group.add(prop);
			}

			const topRidge = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width * 0.86, 0.16, 0.38),
				mossMat,
			);
			topRidge.position.set(0, 0.98, 0);
			group.add(topRidge);
			break;
		}

		case "overhead_sign": {
			const spec = OBSTACLE_SPECS.overhead_sign;
			const postOffset = spec.width / 2 - 0.14;
			const pillarMat = biomeId === "drought" ? rockPrimaryMat : barkMat;

			for (const xPos of [-postOffset, postOffset]) {
				const pillar = new THREE.Mesh(
					new THREE.CylinderGeometry(0.2, 0.26, 3.2, 10),
					pillarMat,
				);
				pillar.position.set(xPos, 1.6, 0);
				group.add(pillar);
			}

			if (biomeId === "drought") {
				const lintel = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width + 0.3, 1.05, 0.85),
					rockAccentMat,
				);
				lintel.position.set(0, 2.1, 0);
				group.add(lintel);

				const topSlab = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width + 0.5, 0.42, 0.95),
					mossMat,
				);
				topSlab.position.set(0, 2.75, 0);
				group.add(topSlab);
			} else {
				const branchGeo = new THREE.CylinderGeometry(0.32, 0.36, spec.width + 0.5, 10);
				branchGeo.rotateZ(Math.PI / 2);
				const branch = new THREE.Mesh(branchGeo, barkMat);
				branch.position.set(0, 2.38, 0);
				group.add(branch);

				const canopy = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width + 0.35, 0.65, 0.9),
					darkLeafMat,
				);
				canopy.position.set(0, 2.78, 0);
				group.add(canopy);

				for (let i = -3; i <= 3; i += 1) {
					const vineLen = 0.52 + ((Math.abs(i) * 19) % 4) * 0.08;
					const vine = new THREE.Mesh(
						new THREE.BoxGeometry(0.14, vineLen, 0.14),
						i % 2 === 0 ? mossMat : darkLeafMat,
					);
					vine.position.set(i * 0.42, 2.02 - vineLen / 2, 0.18);
					group.add(vine);
				}
			}
			break;
		}

		case "van": {
			// Rideable long obstacle replacing the alpine van/bus!
			const spec = OBSTACLE_SPECS.van;
			group.add(createContactShadow(spec.width * 1.1, spec.length * 1.02, 0.34));

			if (biomeId === "drought") {
				const baseRock = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width, 1.55, spec.length),
					rockAccentMat,
				);
				baseRock.position.set(0, 0.78, 0);
				group.add(baseRock);

				const midLayer = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width - 0.16, 0.68, spec.length - 0.25),
					rockPrimaryMat,
				);
				midLayer.position.set(0, 1.88, 0);
				group.add(midLayer);

				const rideDeck = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width - 0.3, 0.16, spec.length - 0.45),
					mossMat,
				);
				rideDeck.position.set(0, spec.height - 0.04, 0);
				group.add(rideDeck);

				for (const zOff of [-2.1, 0, 2.1]) {
					const chunk = new THREE.Mesh(
						new THREE.DodecahedronGeometry(0.65, 0),
						rockPrimaryMat,
					);
					chunk.position.set((zOff === 0 ? 1 : -1) * (spec.width / 2 - 0.1), 0.65, zOff);
					group.add(chunk);
				}
			} else {
				const trunkGeo = new THREE.CylinderGeometry(
					spec.width * 0.46,
					spec.width * 0.5,
					spec.length,
					14,
				);
				trunkGeo.rotateX(Math.PI / 2);
				const mainTrunk = new THREE.Mesh(trunkGeo, barkMat);
				mainTrunk.position.set(0, 1.15, 0);
				group.add(mainTrunk);

				const rideDeck = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width - 0.32, 0.22, spec.length - 0.35),
					mossMat,
				);
				rideDeck.position.set(0, spec.height - 0.08, 0);
				group.add(rideDeck);

				for (const zOff of [-2.4, 0.2, 2.4]) {
					for (const side of [-1, 1] as const) {
						const tuft = new THREE.Mesh(
							new THREE.DodecahedronGeometry(0.55, 0),
							side > 0 ? darkLeafMat : mossMat,
						);
						tuft.scale.set(1.1, 0.75, 1.2);
						tuft.position.set(side * (spec.width * 0.46), 0.52, zOff);
						group.add(tuft);
					}
				}
			}
			break;
		}

		case "ramp": {
			const spec = OBSTACLE_SPECS.ramp;
			const wedgeMat = biomeId === "drought" ? rockPrimaryMat : barkMat;
			const accentHex =
				biomeId === "drought" ? 0xfacc15 : biomeId === "swamp" ? 0xa3e635 : 0x4ade80;
			const chevronMat = createStandardMaterial(accentHex, {
				emissive: accentHex,
				emissiveIntensity: 0.95,
				roughness: 0.25,
			});

			const wedge = new THREE.Mesh(getRampGeometry(), wedgeMat);
			group.add(wedge);

			const runLen = spec.length - 0.45;
			const slopeLen = Math.hypot(runLen, spec.height);
			const slopeAngle = Math.atan2(spec.height, runLen);
			const slopeCenterZ = 0.225;

			for (const xSide of [-spec.width / 2 - 0.04, spec.width / 2 + 0.04]) {
				const sideRail = new THREE.Mesh(
					new THREE.BoxGeometry(0.14, 0.2, slopeLen),
					chevronMat,
				);
				sideRail.position.set(xSide, spec.height / 2 + 0.08, slopeCenterZ);
				sideRail.rotation.x = slopeAngle;
				group.add(sideRail);
			}

			for (const t of [0.22, 0.5, 0.78]) {
				const yPos = 0.06 + (spec.height - 0.06) * t + 0.04;
				const zPos = spec.length / 2 - runLen * t;
				const leftArm = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width * 0.34, 0.05, 0.22),
					chevronMat,
				);
				leftArm.position.set(-spec.width * 0.14, yPos, zPos);
				leftArm.rotation.x = slopeAngle;
				leftArm.rotation.y = 0.42;
				group.add(leftArm);

				const rightArm = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width * 0.34, 0.05, 0.22),
					chevronMat,
				);
				rightArm.position.set(spec.width * 0.14, yPos, zPos);
				rightArm.rotation.x = slopeAngle;
				rightArm.rotation.y = -0.42;
				group.add(rightArm);
			}
			break;
		}

		case "boulder": {
			const spec = OBSTACLE_SPECS.boulder;
			group.add(createContactShadow(spec.width * 1.12, spec.length * 1.12, 0.32));
			const [mainGeo, sideGeo] = getBoulderGeometries();

			const main = new THREE.Mesh(mainGeo, rockPrimaryMat);
			main.scale.set(1.06, 0.94, 0.96);
			main.position.set(0, 1.05, 0);
			group.add(main);

			const side = new THREE.Mesh(sideGeo, rockAccentMat);
			side.scale.set(1.05, 0.85, 1.0);
			side.position.set(0.75, 0.62, 0.44);
			group.add(side);

			const crest = new THREE.Mesh(sideGeo, mossMat);
			crest.scale.set(1.18, 0.42, 1.08);
			crest.position.set(-0.08, 1.9, -0.05);
			group.add(crest);
			break;
		}
	}

	return group;
}
