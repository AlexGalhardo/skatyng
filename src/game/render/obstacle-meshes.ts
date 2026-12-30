import * as THREE from "three";
import { OBSTACLE_SPECS } from "../config/constants.ts";
import type { ObstacleEntity, PowerUpKind } from "../simulation/types.ts";
import { createContactShadow, createToonMaterial } from "./toon.ts";

const VAN_PALETTE = [0x06b6d4, 0xff595e, 0x3b82f6, 0xff9f1c] as const;

let rampGeometryCache: THREE.ExtrudeGeometry | null = null;

function getRampGeometry(): THREE.ExtrudeGeometry {
	if (rampGeometryCache) {
		return rampGeometryCache;
	}
	const spec = OBSTACLE_SPECS.ramp;
	const halfLen = spec.length / 2;
	const shape = new THREE.Shape();
	// Profile in (Z, Y) plane; extruded along X width.
	// Front (near player, +threeZ) is at y = 0; back (further ahead, -threeZ) rises to spec.height.
	shape.moveTo(-halfLen, 0);
	shape.lineTo(halfLen, 0);
	shape.lineTo(-halfLen, spec.height);
	shape.closePath();

	const geo = new THREE.ExtrudeGeometry(shape, {
		depth: spec.width,
		bevelEnabled: false,
	});
	// Rotate so extruded width runs along X centered at 0, and high end is toward -Z (farther downhill).
	geo.translate(0, 0, -spec.width / 2);
	geo.rotateY(Math.PI / 2);
	rampGeometryCache = geo;
	return geo;
}

export function createObstacleMesh(obstacle: ObstacleEntity): THREE.Group {
	const group = new THREE.Group();

	switch (obstacle.kind) {
		case "barrier_low": {
			const spec = OBSTACLE_SPECS.barrier_low;
			group.add(createContactShadow(spec.width * 1.05, 1.05, 0.3));

			const legMat = createToonMaterial(0x1e293b);
			const yellowMat = createToonMaterial(0xfacc15);
			const stripeMat = createToonMaterial(0x0f172a);
			const beaconMat = createToonMaterial(0xff3b30, {
				emissive: 0xff3b30,
				emissiveIntensity: 0.45,
			});

			for (const xPos of [-0.82, 0.82]) {
				const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, spec.height, 0.48), legMat);
				leg.position.set(xPos, spec.height / 2, 0);
				group.add(leg);

				const beacon = new THREE.Mesh(
					new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10),
					beaconMat,
				);
				beacon.position.set(xPos, spec.height + 0.07, 0);
				group.add(beacon);
			}

			const board = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.48, 0.24), yellowMat);
			board.position.set(0, 0.78, 0);
			group.add(board);

			for (const xStripe of [-0.66, -0.22, 0.22, 0.66]) {
				const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.49, 0.26), stripeMat);
				stripe.position.set(xStripe, 0.78, 0);
				stripe.rotation.z = 0.25;
				group.add(stripe);
			}
			break;
		}

		case "overhead_sign": {
			const spec = OBSTACLE_SPECS.overhead_sign;
			const woodMat = createToonMaterial(0x9a5b32);
			const redMat = createToonMaterial(0xef4444);
			const whiteMat = createToonMaterial(0xf8fafc);

			for (const xPos of [-1.14, 1.14]) {
				const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.25, 0.26), woodMat);
				post.position.set(xPos, 1.625, 0);
				group.add(post);

				const base = new THREE.Mesh(
					new THREE.BoxGeometry(0.34, 0.22, 0.42),
					createToonMaterial(0x334155),
				);
				base.position.set(xPos, 0.11, 0);
				group.add(base);
			}

			// Overhead red alpine gate banner leaving clear duck gap underneath (bottomY = 1.24)
			const sign = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 1.15, 0.34), redMat);
			sign.position.set(0, 2.02, 0);
			group.add(sign);

			const innerBanner = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.3, 0.68, 0.37),
				whiteMat,
			);
			innerBanner.position.set(0, 2.02, 0);
			group.add(innerBanner);

			// Bold downward red chevron arrows signaling "DUCK!"
			for (const xOff of [-0.62, 0, 0.62]) {
				const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 4), redMat);
				arrow.rotation.z = Math.PI;
				arrow.rotation.y = Math.PI / 4;
				arrow.position.set(xOff, 2.0, 0.21);
				group.add(arrow);
			}

			// Pitched alpine wooden roof cap
			const roof = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.3, 0.16, 0.56),
				woodMat,
			);
			roof.position.set(0, 2.68, 0);
			group.add(roof);
			break;
		}

		case "van": {
			const spec = OBSTACLE_SPECS.van;
			group.add(createContactShadow(spec.width * 1.12, spec.length * 1.02, 0.36));

			const bodyColor = VAN_PALETTE[obstacle.colorVariant % VAN_PALETTE.length]!;
			const bodyMat = createToonMaterial(bodyColor);
			const roofMat = createToonMaterial(0xfefce8);
			const glassMat = createToonMaterial(0x1e293b);
			const stripeMat = createToonMaterial(0xffffff);
			const bumperMat = createToonMaterial(0xe2e8f0);
			const tireMat = createToonMaterial(0x0f172a);
			const rimMat = createToonMaterial(0xfde047);
			const tailLightMat = createToonMaterial(0xff3b30, {
				emissive: 0xff3b30,
				emissiveIntensity: 0.55,
			});

			// Lower body
			const lower = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width, 1.1, spec.length),
				bodyMat,
			);
			lower.position.set(0, 0.85, 0);
			group.add(lower);

			// Upper cabin + cream rideable roof
			const upper = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.12, 0.92, spec.length - 0.35),
				roofMat,
			);
			upper.position.set(0, 1.82, 0.05);
			group.add(upper);

			const roofPad = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.24, 0.12, spec.length - 0.5),
				createToonMaterial(0xfde68a),
			);
			roofPad.position.set(0, spec.height - 0.04, 0.05);
			group.add(roofPad);

			// Racing stripe along sides
			const belt = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.03, 0.18, spec.length + 0.02),
				stripeMat,
			);
			belt.position.set(0, 1.24, 0);
			group.add(belt);

			// Windows (rear facing approaching skater at +Z, plus sides)
			const rearWindow = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.36, 0.56, 0.08),
				glassMat,
			);
			rearWindow.position.set(0, 1.82, spec.length / 2 - 0.14);
			group.add(rearWindow);

			const sideWindows = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width - 0.06, 0.52, spec.length - 1.1),
				glassMat,
			);
			sideWindows.position.set(0, 1.82, 0.05);
			group.add(sideWindows);

			// Rear bumper + glowing brake lights facing skater (+Z)
			const bumper = new THREE.Mesh(
				new THREE.BoxGeometry(spec.width + 0.08, 0.22, 0.24),
				bumperMat,
			);
			bumper.position.set(0, 0.42, spec.length / 2 + 0.04);
			group.add(bumper);

			for (const xPos of [-0.72, 0.72]) {
				const light = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), tailLightMat);
				light.position.set(xPos, 0.88, spec.length / 2 + 0.02);
				group.add(light);
			}

			// 4 chunky wheels
			const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
			tireGeo.rotateZ(Math.PI / 2);
			const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
			hubGeo.rotateZ(Math.PI / 2);

			for (const zPos of [-2.05, 2.05]) {
				for (const xPos of [-spec.width / 2, spec.width / 2]) {
					const tire = new THREE.Mesh(tireGeo, tireMat);
					tire.position.set(xPos, 0.42, zPos);
					group.add(tire);

					const hub = new THREE.Mesh(hubGeo, rimMat);
					hub.position.set(xPos, 0.42, zPos);
					group.add(hub);
				}
			}
			break;
		}

		case "ramp": {
			const spec = OBSTACLE_SPECS.ramp;
			const rampMat = createToonMaterial(0xd9f99d);
			const sideMat = createToonMaterial(0x1e293b);
			const chevronMat = createToonMaterial(0xf59e0b, {
				emissive: 0xf59e0b,
				emissiveIntensity: 0.25,
			});

			const wedge = new THREE.Mesh(getRampGeometry(), rampMat);
			group.add(wedge);

			// Side curb rails + sloped neon arrow strips
			const slopeLen = Math.hypot(spec.length, spec.height);
			const slopeAngle = Math.atan2(spec.height, spec.length);
			for (const xSide of [-spec.width / 2 + 0.08, spec.width / 2 - 0.08]) {
				const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, slopeLen), sideMat);
				rail.position.set(xSide, spec.height / 2 + 0.05, 0);
				rail.rotation.x = slopeAngle;
				group.add(rail);
			}

			for (const t of [0.25, 0.55, 0.82]) {
				const strip = new THREE.Mesh(
					new THREE.BoxGeometry(spec.width * 0.58, 0.06, 0.36),
					chevronMat,
				);
				strip.position.set(0, spec.height * t + 0.04, spec.length * (0.5 - t));
				strip.rotation.x = slopeAngle;
				group.add(strip);
			}
			break;
		}

		case "boulder": {
			const spec = OBSTACLE_SPECS.boulder;
			group.add(createContactShadow(spec.width * 1.12, spec.length * 1.12, 0.34));

			const rockMat = createToonMaterial(0x64748b);
			const darkRockMat = createToonMaterial(0x475569);
			const snowMat = createToonMaterial(0xf8fafc);
			const coneMat = createToonMaterial(0xff6b35);

			const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.02, 0), rockMat);
			mainRock.scale.set(1.0, 1.05, 0.96);
			mainRock.position.set(0, 0.98, 0);
			mainRock.rotation.set(0.3, obstacle.colorVariant * 0.9, 0.2);
			group.add(mainRock);

			const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), darkRockMat);
			sideRock.position.set(0.55, 0.5, 0.35);
			group.add(sideRock);

			const snowCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), snowMat);
			snowCap.scale.set(1.1, 0.45, 0.95);
			snowCap.position.set(-0.08, 1.72, -0.04);
			group.add(snowCap);

			// Warning traffic cone in front
			const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), coneMat);
			cone.position.set(-0.62, 0.28, 0.72);
			group.add(cone);
			break;
		}
	}

	return group;
}

const sharedCoinOuterGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16);
sharedCoinOuterGeo.rotateX(Math.PI / 2);
const sharedCoinInnerGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.17, 12);
sharedCoinInnerGeo.rotateX(Math.PI / 2);
const sharedCoinOuterMat = createToonMaterial(0xffca28, {
	emissive: 0xf59e0b,
	emissiveIntensity: 0.28,
});
const sharedCoinInnerMat = createToonMaterial(0xfff3b0, {
	emissive: 0xfef08a,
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
		new THREE.TorusGeometry(0.68, 0.08, 10, 22),
		createToonMaterial(primaryColor, {
			emissive: primaryColor,
			emissiveIntensity: 0.45,
		}),
	);
	group.add(ring);

	const coreMat = createToonMaterial(primaryColor, {
		emissive: primaryColor,
		emissiveIntensity: 0.35,
	});
	const whiteMat = createToonMaterial(0xffffff);

	switch (kind) {
		case "magnet": {
			const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 14, Math.PI), coreMat);
			arc.position.y = 0.08;
			const leftTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), whiteMat);
			leftTip.position.set(-0.32, -0.08, 0);
			const rightTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), whiteMat);
			rightTip.position.set(0.32, -0.08, 0);
			group.add(arc, leftTip, rightTip);
			break;
		}
		case "multiplier": {
			const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
			const inner = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), whiteMat);
			inner.rotation.set(0.7, 0.7, 0);
			group.add(star, inner);
			break;
		}
		case "springs": {
			const spring = new THREE.Mesh(
				new THREE.CylinderGeometry(0.24, 0.24, 0.54, 10),
				coreMat,
			);
			const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.32), whiteMat);
			capTop.position.y = 0.28;
			const capBot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.32), whiteMat);
			capBot.position.y = -0.28;
			group.add(spring, capTop, capBot);
			break;
		}
		case "shield": {
			const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), coreMat);
			const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 6), whiteMat);
			group.add(gem, band);
			break;
		}
		case "turbo": {
			const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.76, 8), coreMat);
			cone.rotation.z = -Math.PI / 6;
			const fin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.14), whiteMat);
			fin.position.set(-0.08, -0.2, 0);
			group.add(cone, fin);
			break;
		}
	}

	return group;
}
