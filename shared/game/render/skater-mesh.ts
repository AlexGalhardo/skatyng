import * as THREE from "three";
import type { ActivePowerUp, PlayerState } from "../simulation/types.ts";
import {
	createContactShadow,
	createPhysicalMaterial,
	createStandardMaterial,
	enableShadows,
	getGripTapeTexture,
} from "./pbr-materials.ts";

function createRoundedDeckGeometry(
	width: number,
	length: number,
	thickness: number,
): THREE.ExtrudeGeometry {
	const hw = width / 2;
	const hl = length / 2;
	const r = hw;
	const shape = new THREE.Shape();
	shape.moveTo(-hw, -hl + r);
	shape.lineTo(-hw, hl - r);
	shape.absarc(0, hl - r, r, Math.PI, 0, true);
	shape.lineTo(hw, -hl + r);
	shape.absarc(0, -hl + r, r, 0, Math.PI, true);

	const geo = new THREE.ExtrudeGeometry(shape, {
		depth: thickness,
		bevelEnabled: true,
		bevelThickness: 0.012,
		bevelSize: 0.012,
		bevelSegments: 2,
		curveSegments: 14,
	});
	geo.rotateX(Math.PI / 2);
	geo.translate(0, thickness / 2, 0);
	return geo;
}

export class SkaterRig {
	public readonly root = new THREE.Group();
	private readonly bodyRoot = new THREE.Group();
	private readonly boardGroup = new THREE.Group();
	private readonly deckTiltGroup = new THREE.Group();
	private readonly riderGroup = new THREE.Group();
	private readonly torsoGroup = new THREE.Group();
	private readonly leftArm = new THREE.Group();
	private readonly rightArm = new THREE.Group();
	private readonly leftLeg = new THREE.Group();
	private readonly rightLeg = new THREE.Group();
	private readonly wheels: THREE.Group[] = [];
	private readonly shadow: THREE.Mesh;

	private readonly shieldBubble: THREE.Mesh;
	private readonly turboFlameGroup = new THREE.Group();
	private readonly springsHalo: THREE.Mesh;
	private readonly magnetHalo: THREE.Mesh;

	private rollPhase = 0;

	public constructor() {
		this.shadow = createContactShadow(1.45, 2.1, 0.3);
		this.root.add(this.shadow);
		this.root.add(this.bodyRoot);

		this.buildBoard();
		this.buildRider();
		enableShadows(this.bodyRoot, true, true);

		// Crash Shield translucent geodesic energy sphere
		const shieldGeo = new THREE.IcosahedronGeometry(1.42, 2);
		const shieldMat = new THREE.MeshPhysicalMaterial({
			color: 0x38bdf8,
			transparent: true,
			opacity: 0.22,
			roughness: 0.1,
			metalness: 0.1,
			clearcoat: 1,
			depthWrite: false,
		});
		this.shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
		const shieldWire = new THREE.Mesh(
			new THREE.IcosahedronGeometry(1.46, 1),
			new THREE.MeshBasicMaterial({
				color: 0x7dd3fc,
				transparent: true,
				opacity: 0.45,
				wireframe: true,
				depthWrite: false,
			}),
		);
		this.shieldBubble.add(shieldWire);
		this.shieldBubble.position.set(0, 1.08, 0);
		this.shieldBubble.visible = false;
		this.bodyRoot.add(this.shieldBubble);

		// Turbo jet exhaust cones behind board tail
		const flameMatOuter = new THREE.MeshBasicMaterial({
			color: 0xff6b00,
			transparent: true,
			opacity: 0.85,
		});
		const flameMatInner = new THREE.MeshBasicMaterial({
			color: 0xfff3b0,
			transparent: true,
			opacity: 0.95,
		});
		for (const xOffset of [-0.22, 0.22]) {
			const outer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 12), flameMatOuter);
			outer.rotation.x = Math.PI / 2;
			outer.position.set(xOffset, 0.22, 1.18);
			const inner = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 10), flameMatInner);
			inner.rotation.x = Math.PI / 2;
			inner.position.set(xOffset, 0.22, 0.98);
			this.turboFlameGroup.add(outer, inner);
		}
		this.turboFlameGroup.visible = false;
		this.bodyRoot.add(this.turboFlameGroup);

		// Air Springs glowing mint ring beneath board
		this.springsHalo = new THREE.Mesh(
			new THREE.TorusGeometry(0.68, 0.055, 12, 28),
			new THREE.MeshBasicMaterial({
				color: 0x2dd4bf,
				transparent: true,
				opacity: 0.85,
			}),
		);
		this.springsHalo.rotation.x = Math.PI / 2;
		this.springsHalo.position.y = 0.09;
		this.springsHalo.visible = false;
		this.bodyRoot.add(this.springsHalo);

		// Coin Magnet magenta aura ring
		this.magnetHalo = new THREE.Mesh(
			new THREE.TorusGeometry(0.95, 0.045, 12, 32),
			new THREE.MeshBasicMaterial({
				color: 0xf43f5e,
				transparent: true,
				opacity: 0.72,
			}),
		);
		this.magnetHalo.rotation.x = Math.PI / 2;
		this.magnetHalo.position.y = 1.05;
		this.magnetHalo.visible = false;
		this.bodyRoot.add(this.magnetHalo);
	}

	private buildBoard(): void {
		this.boardGroup.position.y = 0.14;
		this.bodyRoot.add(this.boardGroup);
		this.boardGroup.add(this.deckTiltGroup);

		const deckMat = createPhysicalMaterial(0x06b6d4, {
			roughness: 0.24,
			metalness: 0.15,
			clearcoat: 0.9,
		});
		const gripMat = createStandardMaterial(0x141821, {
			bumpMap: getGripTapeTexture(),
			bumpScale: 0.025,
			roughness: 0.96,
			metalness: 0.02,
		});
		const accentMat = createStandardMaterial(0xfacc15, {
			roughness: 0.35,
			metalness: 0.2,
		});
		const truckMat = createStandardMaterial(0xdbe3ee, {
			roughness: 0.22,
			metalness: 0.88,
		});
		const bushingMat = createStandardMaterial(0xf43f5e, {
			roughness: 0.45,
			metalness: 0.05,
		});
		const wheelMat = createStandardMaterial(0xff6b35, {
			roughness: 0.38,
			metalness: 0.05,
		});
		const bearingMat = createStandardMaterial(0xe2e8f0, {
			roughness: 0.18,
			metalness: 0.92,
		});

		// Rounded multi-ply downhill longboard/skateboard deck
		const deck = new THREE.Mesh(createRoundedDeckGeometry(0.58, 1.82, 0.055), deckMat);
		deck.position.y = 0.055;
		this.deckTiltGroup.add(deck);

		// Silicon-carbide grip tape inlay
		const grip = new THREE.Mesh(createRoundedDeckGeometry(0.5, 1.66, 0.015), gripMat);
		grip.position.y = 0.095;
		this.deckTiltGroup.add(grip);

		// Subtle racing stripe along tail & nose
		const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 1.5), accentMat);
		stripe.position.y = 0.104;
		this.deckTiltGroup.add(stripe);

		// Brushed aluminum trucks, bushings, and 4 beveled urethane wheels with bearings
		const wheelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.11, 18);
		wheelGeo.rotateZ(Math.PI / 2);
		const hubGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.118, 12);
		hubGeo.rotateZ(Math.PI / 2);

		for (const zPos of [-0.52, 0.52]) {
			const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.2), truckMat);
			baseplate.position.set(0, 0.025, zPos);
			this.deckTiltGroup.add(baseplate);

			const kingpin = new THREE.Mesh(
				new THREE.CylinderGeometry(0.04, 0.04, 0.07, 10),
				bushingMat,
			);
			kingpin.position.set(0, -0.01, zPos);
			this.deckTiltGroup.add(kingpin);

			const axle = new THREE.Mesh(
				new THREE.CylinderGeometry(0.032, 0.032, 0.66, 12),
				truckMat,
			);
			axle.rotation.z = Math.PI / 2;
			axle.position.set(0, -0.03, zPos);
			this.deckTiltGroup.add(axle);

			for (const xPos of [-0.3, 0.3]) {
				const wheelGroup = new THREE.Group();
				wheelGroup.position.set(xPos, -0.03, zPos);
				const tire = new THREE.Mesh(wheelGeo, wheelMat);
				const bearing = new THREE.Mesh(hubGeo, bearingMat);
				wheelGroup.add(tire, bearing);
				this.deckTiltGroup.add(wheelGroup);
				this.wheels.push(wheelGroup);
			}
		}
	}

	private buildRider(): void {
		this.riderGroup.position.y = 0.24;
		this.bodyRoot.add(this.riderGroup);

		const pantsMat = createStandardMaterial(0x1e293b, { roughness: 0.85, metalness: 0.04 });
		const kneePadMat = createStandardMaterial(0x0f172a, { roughness: 0.45, metalness: 0.15 });
		const shoeMat = createStandardMaterial(0xf8fafc, { roughness: 0.55, metalness: 0.05 });
		const shoeSoleMat = createStandardMaterial(0x334155, { roughness: 0.85 });
		const shoeAccentMat = createStandardMaterial(0xef4444, { roughness: 0.45 });
		const hoodieMat = createStandardMaterial(0xea580c, { roughness: 0.78, metalness: 0.03 });
		const hoodieTrimMat = createStandardMaterial(0xfacc15, { roughness: 0.5, metalness: 0.08 });
		const backpackMat = createStandardMaterial(0x1e293b, { roughness: 0.7, metalness: 0.1 });
		const backpackAccentMat = createStandardMaterial(0xfacc15, {
			roughness: 0.4,
			metalness: 0.15,
		});
		const skinMat = createStandardMaterial(0xf1c29b, { roughness: 0.65 });
		const helmetMat = createPhysicalMaterial(0x0ea5e9, {
			roughness: 0.18,
			metalness: 0.15,
			clearcoat: 1.0,
			clearcoatRoughness: 0.08,
		});
		const visorMat = createPhysicalMaterial(0x090d16, {
			roughness: 0.08,
			metalness: 0.85,
			clearcoat: 1.0,
		});

		// Sculpted articulated legs with knee pads and sneakers
		const buildLeg = (target: THREE.Group, x: number, z: number): void => {
			target.position.set(x, 0.62, z);
			const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 8, 12), pantsMat);
			thigh.position.y = -0.24;
			target.add(thigh);

			const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), kneePadMat);
			kneePad.scale.set(1, 0.85, 0.85);
			kneePad.position.set(0, -0.32, -0.08);
			target.add(kneePad);

			const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.36), shoeMat);
			shoe.position.set(0, -0.54, -0.04);
			target.add(shoe);

			const sole = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.045, 0.38), shoeSoleMat);
			sole.position.set(0, -0.61, -0.04);
			target.add(sole);

			const toe = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.075, 0.14), shoeAccentMat);
			toe.position.set(0, -0.53, -0.17);
			target.add(toe);
			this.riderGroup.add(target);
		};

		buildLeg(this.leftLeg, -0.14, -0.24);
		buildLeg(this.rightLeg, 0.14, 0.24);

		// Sculpted torso + technical alpine downhill hoodie + tactical pack
		this.torsoGroup.position.set(0, 0.64, 0);
		this.riderGroup.add(this.torsoGroup);

		const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.32, 10, 16), hoodieMat);
		torso.scale.set(1.12, 1, 0.78);
		torso.position.y = 0.34;
		this.torsoGroup.add(torso);

		const chestStripe = new THREE.Mesh(
			new THREE.CylinderGeometry(0.27, 0.26, 0.11, 16),
			hoodieTrimMat,
		);
		chestStripe.scale.set(1.06, 1, 0.78);
		chestStripe.position.y = 0.32;
		this.torsoGroup.add(chestStripe);

		const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 10, 18), hoodieMat);
		collar.rotation.x = Math.PI / 2;
		collar.position.set(0, 0.64, 0.02);
		this.torsoGroup.add(collar);

		// Technical backpack facing the chase camera (+Z)
		const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.46, 0.22), backpackMat);
		backpack.position.set(0, 0.36, 0.24);
		this.torsoGroup.add(backpack);

		const packTop = new THREE.Mesh(
			new THREE.CylinderGeometry(0.19, 0.2, 0.38, 12),
			backpackAccentMat,
		);
		packTop.rotation.z = Math.PI / 2;
		packTop.scale.set(0.65, 1, 0.6);
		packTop.position.set(0, 0.56, 0.24);
		this.torsoGroup.add(packTop);

		const reflectorStrip = new THREE.Mesh(
			new THREE.BoxGeometry(0.32, 0.06, 0.04),
			createStandardMaterial(0x38bdf8, {
				emissive: 0x38bdf8,
				emissiveIntensity: 0.75,
				roughness: 0.2,
			}),
		);
		reflectorStrip.position.set(0, 0.25, 0.36);
		this.torsoGroup.add(reflectorStrip);

		// Head + Aerodynamic Full-Face Downhill Helmet + Reflective Visor
		const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), skinMat);
		head.position.set(0, 0.84, 0);
		this.torsoGroup.add(head);

		const helmet = new THREE.Mesh(
			new THREE.SphereGeometry(0.255, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.68),
			helmetMat,
		);
		helmet.position.set(0, 0.86, 0.01);
		this.torsoGroup.add(helmet);

		// Aerodynamic rear spoiler fin on helmet
		const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.36), hoodieTrimMat);
		fin.position.set(0, 1.04, 0.08);
		fin.rotation.x = -0.18;
		this.torsoGroup.add(fin);

		const visor = new THREE.Mesh(
			new THREE.CylinderGeometry(
				0.252,
				0.252,
				0.13,
				18,
				1,
				true,
				-Math.PI * 0.38,
				Math.PI * 0.76,
			),
			visorMat,
		);
		visor.rotation.y = Math.PI;
		visor.position.set(0, 0.85, -0.01);
		this.torsoGroup.add(visor);

		// Sculpted arms with gloves
		const buildArm = (arm: THREE.Group, x: number): void => {
			arm.position.set(x, 0.58, 0);
			const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.36, 8, 12), hoodieMat);
			sleeve.position.y = -0.22;
			arm.add(sleeve);

			const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), kneePadMat);
			glove.position.y = -0.49;
			arm.add(glove);
			this.torsoGroup.add(arm);
		};

		buildArm(this.leftArm, -0.36);
		buildArm(this.rightArm, 0.36);
	}

	public update(
		player: Readonly<PlayerState>,
		speed: number,
		activePowerUps: readonly ActivePowerUp[],
		dt: number,
		elapsed: number,
	): void {
		this.root.position.set(player.x, 0, 0);
		this.bodyRoot.position.y = player.y;

		const altitude = Math.max(0, player.y - player.groundY);
		this.shadow.position.y = player.groundY + 0.03;
		const shadowScale = Math.max(0.35, 1 - altitude * 0.14);
		this.shadow.scale.set(1.45 * shadowScale, 1, 2.1 * shadowScale);

		const squash = player.squashAmount;
		const scaleY = 1 - squash * 0.45;
		const scaleXZ = 1 + squash * 0.28;
		this.bodyRoot.scale.set(scaleXZ, scaleY, scaleXZ);

		const wheelDelta = speed * dt * 2.1;
		for (const wheel of this.wheels) {
			wheel.rotation.x -= wheelDelta;
		}

		const lean = Math.max(-0.45, Math.min(0.45, -player.lateralVelocity * 0.025));
		this.bodyRoot.rotation.z = lean;
		this.bodyRoot.rotation.y = lean * 0.35;

		let targetPitch = 0;
		if (player.onRamp) {
			targetPitch = 0.42;
		} else if (player.turboActive) {
			targetPitch = 0.16;
		} else if (!player.grounded) {
			targetPitch = Math.max(-0.35, Math.min(0.38, player.vy * 0.022));
		}
		this.boardGroup.rotation.x +=
			(targetPitch - this.boardGroup.rotation.x) * Math.min(1, dt * 14);

		this.deckTiltGroup.rotation.z =
			player.kickflipProgress > 0 && player.kickflipProgress < 1
				? player.kickflipProgress * Math.PI * 2
				: 0;

		this.rollPhase += dt * (4 + speed * 0.15);
		const isDucking = player.duckTimer > 0;

		if (isDucking) {
			this.riderGroup.position.y = 0.06;
			this.torsoGroup.rotation.x = -1.08;
			this.leftArm.rotation.x = 1.25;
			this.rightArm.rotation.x = 1.25;
			this.leftArm.rotation.z = -0.25;
			this.rightArm.rotation.z = 0.25;
			this.leftLeg.scale.y = 0.65;
			this.rightLeg.scale.y = 0.65;
		} else if (!player.grounded && !player.turboActive) {
			this.riderGroup.position.y = 0.34;
			this.torsoGroup.rotation.x = -0.25;
			this.leftArm.rotation.x = -0.35;
			this.rightArm.rotation.x = -0.35;
			this.leftArm.rotation.z = -0.85;
			this.rightArm.rotation.z = 0.85;
			this.leftLeg.scale.y = 0.84;
			this.rightLeg.scale.y = 0.84;
		} else {
			const bob = Math.sin(this.rollPhase) * 0.032;
			this.riderGroup.position.y = 0.24 + bob;
			this.torsoGroup.rotation.x = -0.26;
			this.leftArm.rotation.x = Math.sin(this.rollPhase) * 0.18;
			this.rightArm.rotation.x = -Math.sin(this.rollPhase) * 0.18;
			this.leftArm.rotation.z = -0.42 + lean * 0.5;
			this.rightArm.rotation.z = 0.42 + lean * 0.5;
			this.leftLeg.scale.y = 1;
			this.rightLeg.scale.y = 1;
		}

		const hasShield = activePowerUps.some((p) => p.kind === "shield");
		const hasTurbo = activePowerUps.some((p) => p.kind === "turbo");
		const hasSprings = activePowerUps.some((p) => p.kind === "springs");
		const hasMagnet = activePowerUps.some((p) => p.kind === "magnet");

		this.shieldBubble.visible = hasShield;
		if (hasShield) {
			this.shieldBubble.rotation.y = elapsed * 1.4;
			const pulse = 1 + Math.sin(elapsed * 8) * 0.04;
			this.shieldBubble.scale.setScalar(pulse);
		}

		this.turboFlameGroup.visible = hasTurbo;
		if (hasTurbo) {
			const flicker = 0.85 + Math.sin(elapsed * 42) * 0.25;
			this.turboFlameGroup.scale.set(1, 1, flicker);
		}

		this.springsHalo.visible = hasSprings;
		if (hasSprings) {
			this.springsHalo.rotation.z = elapsed * 5;
			const s = 0.92 + Math.sin(elapsed * 10) * 0.1;
			this.springsHalo.scale.setScalar(s);
		}

		this.magnetHalo.visible = hasMagnet;
		if (hasMagnet) {
			this.magnetHalo.rotation.z = -elapsed * 4;
			this.magnetHalo.position.y = 1.05 + Math.sin(elapsed * 7) * 0.12;
		}

		if (player.invulnerableTimer > 0 && !hasShield && !hasTurbo) {
			this.bodyRoot.visible = Math.floor(elapsed * 16) % 2 === 0;
		} else {
			this.bodyRoot.visible = true;
		}
	}
}
