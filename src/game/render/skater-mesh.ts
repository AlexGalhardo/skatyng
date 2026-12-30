import * as THREE from "three";
import type { ActivePowerUp, PlayerState } from "../simulation/types.ts";
import { createContactShadow, createToonMaterial } from "./toon.ts";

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
	private readonly wheels: THREE.Mesh[] = [];
	private readonly shadow: THREE.Mesh;

	private readonly shieldBubble: THREE.Mesh;
	private readonly turboFlameGroup = new THREE.Group();
	private readonly springsHalo: THREE.Mesh;
	private readonly magnetHalo: THREE.Mesh;

	private rollPhase = 0;

	public constructor() {
		this.shadow = createContactShadow(1.35, 1.95, 0.36);
		this.root.add(this.shadow);
		this.root.add(this.bodyRoot);

		this.buildBoard();
		this.buildRider();

		// Crash Shield translucent geodesic sphere
		const shieldGeo = new THREE.IcosahedronGeometry(1.38, 1);
		const shieldMat = new THREE.MeshBasicMaterial({
			color: 0x38bdf8,
			transparent: true,
			opacity: 0.24,
			wireframe: false,
			depthWrite: false,
		});
		this.shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
		const shieldWire = new THREE.Mesh(
			new THREE.IcosahedronGeometry(1.42, 1),
			new THREE.MeshBasicMaterial({
				color: 0x7dd3fc,
				transparent: true,
				opacity: 0.55,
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
			const outer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.25, 8), flameMatOuter);
			outer.rotation.x = Math.PI / 2;
			outer.position.set(xOffset, 0.22, 1.15);
			const inner = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.85, 8), flameMatInner);
			inner.rotation.x = Math.PI / 2;
			inner.position.set(xOffset, 0.22, 0.95);
			this.turboFlameGroup.add(outer, inner);
		}
		this.turboFlameGroup.visible = false;
		this.bodyRoot.add(this.turboFlameGroup);

		// Air Springs glowing mint ring beneath board
		this.springsHalo = new THREE.Mesh(
			new THREE.TorusGeometry(0.65, 0.06, 8, 20),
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
			new THREE.TorusGeometry(0.92, 0.045, 8, 24),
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

		const deckMat = createToonMaterial(0x06b6d4);
		const gripMat = createToonMaterial(0x1e293b);
		const stripeMat = createToonMaterial(0xfacc15);
		const truckMat = createToonMaterial(0xe2e8f0);
		const wheelMat = createToonMaterial(0xff6b35);

		// Main skateboard deck + kicktails
		const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 1.38), deckMat);
		deck.position.y = 0.06;
		this.deckTiltGroup.add(deck);

		const grip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.02, 1.24), gripMat);
		grip.position.y = 0.105;
		this.deckTiltGroup.add(grip);

		const nose = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.28), stripeMat);
		nose.position.set(0, 0.1, -0.76);
		nose.rotation.x = 0.28;
		this.deckTiltGroup.add(nose);

		const tail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.28), stripeMat);
		tail.position.set(0, 0.1, 0.76);
		tail.rotation.x = -0.28;
		this.deckTiltGroup.add(tail);

		// Trucks & 4 wheels
		const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12);
		wheelGeo.rotateZ(Math.PI / 2);

		for (const zPos of [-0.46, 0.46]) {
			const axle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.08), truckMat);
			axle.position.set(0, -0.02, zPos);
			this.deckTiltGroup.add(axle);

			for (const xPos of [-0.28, 0.28]) {
				const wheel = new THREE.Mesh(wheelGeo, wheelMat);
				wheel.position.set(xPos, -0.03, zPos);
				this.deckTiltGroup.add(wheel);
				this.wheels.push(wheel);
			}
		}
	}

	private buildRider(): void {
		this.riderGroup.position.y = 0.24;
		this.bodyRoot.add(this.riderGroup);

		const pantsMat = createToonMaterial(0x1e3a5f);
		const shoeMat = createToonMaterial(0xf8fafc);
		const shoeAccentMat = createToonMaterial(0xff595e);
		const hoodieMat = createToonMaterial(0xff6b35);
		const hoodieTrimMat = createToonMaterial(0xfef08a);
		const backpackMat = createToonMaterial(0xfacc15);
		const skinMat = createToonMaterial(0xffcba4);
		const helmetMat = createToonMaterial(0x22d3ee);
		const visorMat = createToonMaterial(0x0f172a);

		// Legs in skateboard stance (slightly staggered front/back foot)
		const buildLeg = (target: THREE.Group, x: number, z: number): void => {
			target.position.set(x, 0.62, z);
			const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), pantsMat);
			thigh.position.y = -0.26;
			target.add(thigh);

			const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.36), shoeMat);
			shoe.position.set(0, -0.56, -0.04);
			target.add(shoe);

			const toe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.14), shoeAccentMat);
			toe.position.set(0, -0.54, -0.17);
			target.add(toe);
			this.riderGroup.add(target);
		};

		buildLeg(this.leftLeg, -0.14, -0.22);
		buildLeg(this.rightLeg, 0.14, 0.24);

		// Torso group pivots from hips for downhill tuck animation
		this.torsoGroup.position.set(0, 0.64, 0);
		this.riderGroup.add(this.torsoGroup);

		const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.64, 0.36), hoodieMat);
		torso.position.y = 0.34;
		this.torsoGroup.add(torso);

		const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.38), hoodieTrimMat);
		stripe.position.y = 0.32;
		this.torsoGroup.add(stripe);

		// Sunny yellow backpack on rider's back (+Z faces camera!)
		const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.22), backpackMat);
		backpack.position.set(0, 0.36, 0.24);
		this.torsoGroup.add(backpack);

		const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), helmetMat);
		pocket.position.set(0, 0.26, 0.35);
		this.torsoGroup.add(pocket);

		// Head + Skate Helmet + Dark Shades
		const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
		head.position.set(0, 0.84, 0);
		this.torsoGroup.add(head);

		const helmet = new THREE.Mesh(
			new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
			helmetMat,
		);
		helmet.position.set(0, 0.86, 0);
		this.torsoGroup.add(helmet);

		const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.46), hoodieTrimMat);
		helmetStripe.position.set(0, 1.03, 0);
		this.torsoGroup.add(helmetStripe);

		const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.12), visorMat);
		visor.position.set(0, 0.83, -0.19);
		this.torsoGroup.add(visor);

		// Arms for carving balance
		const buildArm = (arm: THREE.Group, x: number): void => {
			arm.position.set(x, 0.58, 0);
			const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), hoodieMat);
			sleeve.position.y = -0.22;
			arm.add(sleeve);

			const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), visorMat);
			glove.position.y = -0.5;
			arm.add(glove);
			this.torsoGroup.add(arm);
		};

		buildArm(this.leftArm, -0.37);
		buildArm(this.rightArm, 0.37);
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

		// Shadow stays planted on the active surface beneath the skater and shrinks with altitude
		const altitude = Math.max(0, player.y - player.groundY);
		this.shadow.position.y = player.groundY + 0.03;
		const shadowScale = Math.max(0.35, 1 - altitude * 0.14);
		this.shadow.scale.set(1.35 * shadowScale, 1, 1.95 * shadowScale);

		// Squash & stretch juice
		const squash = player.squashAmount;
		const scaleY = 1 - squash * 0.45;
		const scaleXZ = 1 + squash * 0.28;
		this.bodyRoot.scale.set(scaleXZ, scaleY, scaleXZ);

		// Spin urethane wheels proportional to downhill speed
		const wheelDelta = speed * dt * 2.1;
		for (const wheel of this.wheels) {
			wheel.rotation.x -= wheelDelta;
		}

		// Carving lean into lateral movement
		const lean = Math.max(-0.45, Math.min(0.45, -player.lateralVelocity * 0.025));
		this.bodyRoot.rotation.z = lean;
		this.bodyRoot.rotation.y = lean * 0.35;

		// Ramp pitch or jump nose pitch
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

		// Kickflip roll spin on the skateboard deck during jumps
		this.deckTiltGroup.rotation.z =
			player.kickflipProgress > 0 && player.kickflipProgress < 1
				? player.kickflipProgress * Math.PI * 2
				: 0;

		// Downhill skating stance vs Aero Tuck vs Jump pose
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
			// Tucked ollie knees + wide balance arms
			this.riderGroup.position.y = 0.34;
			this.torsoGroup.rotation.x = -0.25;
			this.leftArm.rotation.x = -0.35;
			this.rightArm.rotation.x = -0.35;
			this.leftArm.rotation.z = -0.85;
			this.rightArm.rotation.z = 0.85;
			this.leftLeg.scale.y = 0.84;
			this.rightLeg.scale.y = 0.84;
		} else {
			// Rhythmic downhill carving stance
			const bob = Math.sin(this.rollPhase) * 0.035;
			this.riderGroup.position.y = 0.24 + bob;
			this.torsoGroup.rotation.x = -0.22;
			this.leftArm.rotation.x = Math.sin(this.rollPhase) * 0.18;
			this.rightArm.rotation.x = -Math.sin(this.rollPhase) * 0.18;
			this.leftArm.rotation.z = -0.42 + lean * 0.5;
			this.rightArm.rotation.z = 0.42 + lean * 0.5;
			this.leftLeg.scale.y = 1;
			this.rightLeg.scale.y = 1;
		}

		// Power-up visuals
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

		// Brief post-shield/post-turbo invulnerability blink
		if (player.invulnerableTimer > 0 && !hasShield && !hasTurbo) {
			this.bodyRoot.visible = Math.floor(elapsed * 16) % 2 === 0;
		} else {
			this.bodyRoot.visible = true;
		}
	}
}
