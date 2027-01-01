import * as THREE from "three";

export interface PbrTextureSet {
	map: THREE.CanvasTexture;
	bumpMap: THREE.CanvasTexture;
	normalMap: THREE.CanvasTexture;
	roughnessMap?: THREE.CanvasTexture;
}

let asphaltCache: PbrTextureSet | null = null;
let snowCache: PbrTextureSet | null = null;
let rockCache: PbrTextureSet | null = null;
let woodCache: PbrTextureSet | null = null;
let waterNormalCache: THREE.CanvasTexture | null = null;
let hazardCache: THREE.CanvasTexture | null = null;
let gripTapeCache: THREE.CanvasTexture | null = null;
let sharedShadowMaterial: THREE.MeshBasicMaterial | null = null;
let sharedShadowGeometry: THREE.CircleGeometry | null = null;

function hash2d(x: number, y: number, seed: number): number {
	let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
	n = (n ^ (n >>> 13)) >>> 0;
	n = Math.imul(n, 1274126177) >>> 0;
	return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) {
		throw new Error("Unable to acquire 2D canvas context for procedural PBR texture.");
	}
	return [canvas, ctx];
}

function finalizeTexture(
	canvas: HTMLCanvasElement,
	repeatX: number,
	repeatY: number,
	isColor: boolean,
): THREE.CanvasTexture {
	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(repeatX, repeatY);
	tex.anisotropy = 8;
	tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
	tex.needsUpdate = true;
	return tex;
}

/**
 * Generates a tileable tangent-space OpenGL normal map from a grayscale height canvas
 * using a 3x3 Sobel gradient filter for crisp photoreal micro-surface lighting.
 */
function createNormalMapFromHeight(
	heightCanvas: HTMLCanvasElement,
	strength: number,
	repeatX: number,
	repeatY: number,
): THREE.CanvasTexture {
	const w = heightCanvas.width;
	const h = heightCanvas.height;
	const srcCtx = heightCanvas.getContext("2d");
	const [outCanvas, outCtx] = makeCanvas(w, h);
	if (!srcCtx) {
		return finalizeTexture(outCanvas, repeatX, repeatY, false);
	}
	const src = srcCtx.getImageData(0, 0, w, h).data;
	const outImg = outCtx.createImageData(w, h);
	const out = outImg.data;

	const sample = (x: number, y: number): number => {
		const wx = ((x % w) + w) % w;
		const wy = ((y % h) + h) % h;
		return (src[(wy * w + wx) * 4] ?? 128) / 255;
	};

	for (let y = 0; y < h; y += 1) {
		for (let x = 0; x < w; x += 1) {
			const tl = sample(x - 1, y - 1);
			const t = sample(x, y - 1);
			const tr = sample(x + 1, y - 1);
			const l = sample(x - 1, y);
			const r = sample(x + 1, y);
			const bl = sample(x - 1, y + 1);
			const b = sample(x, y + 1);
			const br = sample(x + 1, y + 1);

			const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
			const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
			const nx = -dx;
			const ny = -dy;
			const nz = 1.0;
			const invLen = 1 / Math.hypot(nx, ny, nz);

			const idx = (y * w + x) * 4;
			out[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
			out[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
			out[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
			out[idx + 3] = 255;
		}
	}
	outCtx.putImageData(outImg, 0, 0);
	return finalizeTexture(outCanvas, repeatX, repeatY, false);
}

/**
 * Procedural weathered alpine asphalt with aggregate mineral grain, subtle tire wear tracks,
 * and transverse expansion seams.
 */
export function getAsphaltTextures(): PbrTextureSet {
	if (asphaltCache) {
		return asphaltCache;
	}
	const size = 512;
	const [albedoCanvas, aCtx] = makeCanvas(size, size);
	const [bumpCanvas, bCtx] = makeCanvas(size, size);
	const [roughCanvas, rCtx] = makeCanvas(size, size);

	aCtx.fillStyle = "#363c46";
	aCtx.fillRect(0, 0, size, size);
	bCtx.fillStyle = "#808080";
	bCtx.fillRect(0, 0, size, size);
	rCtx.fillStyle = "#d4d4d4";
	rCtx.fillRect(0, 0, size, size);

	// Subtle wheel wear tracks in all 3 lanes (slightly smoother / darker)
	const laneCenters = [size * 0.22, size * 0.5, size * 0.78];
	for (const cx of laneCenters) {
		const gradA = aCtx.createLinearGradient(cx - 48, 0, cx + 48, 0);
		gradA.addColorStop(0, "rgba(18, 22, 28, 0)");
		gradA.addColorStop(0.5, "rgba(18, 22, 28, 0.28)");
		gradA.addColorStop(1, "rgba(18, 22, 28, 0)");
		aCtx.fillStyle = gradA;
		aCtx.fillRect(cx - 48, 0, 96, size);

		const gradR = rCtx.createLinearGradient(cx - 48, 0, cx + 48, 0);
		gradR.addColorStop(0, "rgba(130, 130, 130, 0)");
		gradR.addColorStop(0.5, "rgba(130, 130, 130, 0.35)");
		gradR.addColorStop(1, "rgba(130, 130, 130, 0)");
		rCtx.fillStyle = gradR;
		rCtx.fillRect(cx - 48, 0, 96, size);
	}

	// Fine aggregate mineral speckles
	const aImg = aCtx.getImageData(0, 0, size, size);
	const bImg = bCtx.getImageData(0, 0, size, size);
	const rImg = rCtx.getImageData(0, 0, size, size);
	for (let y = 0; y < size; y += 2) {
		for (let x = 0; x < size; x += 2) {
			const h = hash2d(x, y, 17);
			const delta = (h - 0.5) * 34;
			const bumpVal = Math.max(0, Math.min(255, Math.round(128 + (h - 0.5) * 110)));
			const roughVal = Math.max(140, Math.min(248, Math.round(212 + (h - 0.5) * 44)));
			for (let dy = 0; dy < 2; dy += 1) {
				for (let dx = 0; dx < 2; dx += 1) {
					const idx = ((y + dy) * size + (x + dx)) * 4;
					aImg.data[idx] = Math.max(0, Math.min(255, aImg.data[idx]! + delta));
					aImg.data[idx + 1] = Math.max(0, Math.min(255, aImg.data[idx + 1]! + delta));
					aImg.data[idx + 2] = Math.max(0, Math.min(255, aImg.data[idx + 2]! + delta));
					bImg.data[idx] = bumpVal;
					bImg.data[idx + 1] = bumpVal;
					bImg.data[idx + 2] = bumpVal;
					rImg.data[idx] = roughVal;
					rImg.data[idx + 1] = roughVal;
					rImg.data[idx + 2] = roughVal;
				}
			}
		}
	}
	aCtx.putImageData(aImg, 0, 0);
	bCtx.putImageData(bImg, 0, 0);
	rCtx.putImageData(rImg, 0, 0);

	// Subtle transverse tar expansion joints
	aCtx.strokeStyle = "rgba(18, 20, 26, 0.55)";
	aCtx.lineWidth = 3;
	bCtx.strokeStyle = "rgba(40, 40, 40, 0.7)";
	bCtx.lineWidth = 3;
	for (const yPos of [128, 384]) {
		aCtx.beginPath();
		aCtx.moveTo(0, yPos);
		aCtx.lineTo(size, yPos);
		aCtx.stroke();

		bCtx.beginPath();
		bCtx.moveTo(0, yPos);
		bCtx.lineTo(size, yPos);
		bCtx.stroke();
	}

	asphaltCache = {
		map: finalizeTexture(albedoCanvas, 1, 2, true),
		bumpMap: finalizeTexture(bumpCanvas, 1, 2, false),
		normalMap: createNormalMapFromHeight(bumpCanvas, 2.2, 1, 2),
		roughnessMap: finalizeTexture(roughCanvas, 1, 2, false),
	};
	return asphaltCache;
}

/**
 * Procedural wind-swept alpine snow with subtle blue drift troughs and ice crystal sparkle.
 */
export function getSnowTextures(): PbrTextureSet {
	if (snowCache) {
		return snowCache;
	}
	const size = 256;
	const [albedoCanvas, aCtx] = makeCanvas(size, size);
	const [bumpCanvas, bCtx] = makeCanvas(size, size);

	aCtx.fillStyle = "#eef6ff";
	aCtx.fillRect(0, 0, size, size);
	bCtx.fillStyle = "#888888";
	bCtx.fillRect(0, 0, size, size);

	// Diagonal wind-blown snow drifts
	for (let i = 0; i < 28; i += 1) {
		const y = (i / 28) * size;
		const gradA = aCtx.createLinearGradient(0, y, size, y + 18);
		gradA.addColorStop(0, "rgba(198, 220, 245, 0)");
		gradA.addColorStop(0.5, "rgba(198, 220, 245, 0.35)");
		gradA.addColorStop(1, "rgba(255, 255, 255, 0)");
		aCtx.fillStyle = gradA;
		aCtx.fillRect(0, y, size, 16);

		const gradB = bCtx.createLinearGradient(0, y, 0, y + 18);
		gradB.addColorStop(0, "rgba(110, 110, 110, 0.25)");
		gradB.addColorStop(0.5, "rgba(210, 210, 210, 0.45)");
		gradB.addColorStop(1, "rgba(110, 110, 110, 0.25)");
		bCtx.fillStyle = gradB;
		bCtx.fillRect(0, y, size, 18);
	}

	// Ice sparkle micro-grain
	for (let i = 0; i < 900; i += 1) {
		const x = Math.floor(hash2d(i, 3, 41) * size);
		const y = Math.floor(hash2d(i, 7, 41) * size);
		aCtx.fillStyle = "rgba(255, 255, 255, 0.85)";
		aCtx.fillRect(x, y, 2, 2);
		bCtx.fillStyle = "rgba(245, 245, 245, 0.7)";
		bCtx.fillRect(x, y, 2, 2);
	}

	snowCache = {
		map: finalizeTexture(albedoCanvas, 3, 3, true),
		bumpMap: finalizeTexture(bumpCanvas, 3, 3, false),
		normalMap: createNormalMapFromHeight(bumpCanvas, 1.8, 3, 3),
	};
	return snowCache;
}

/**
 * Procedural striated granite cliff & boulder rock texture.
 */
export function getRockTextures(): PbrTextureSet {
	if (rockCache) {
		return rockCache;
	}
	const size = 256;
	const [albedoCanvas, aCtx] = makeCanvas(size, size);
	const [bumpCanvas, bCtx] = makeCanvas(size, size);

	aCtx.fillStyle = "#6d7888";
	aCtx.fillRect(0, 0, size, size);
	bCtx.fillStyle = "#808080";
	bCtx.fillRect(0, 0, size, size);

	for (let i = 0; i < 42; i += 1) {
		const y = Math.floor(hash2d(i, 11, 99) * size);
		const h = 4 + Math.floor(hash2d(i, 19, 99) * 14);
		const shade =
			hash2d(i, 23, 99) > 0.5 ? "rgba(220, 230, 242, 0.16)" : "rgba(25, 32, 42, 0.24)";
		aCtx.fillStyle = shade;
		aCtx.fillRect(0, y, size, h);

		bCtx.fillStyle =
			hash2d(i, 23, 99) > 0.5 ? "rgba(210, 210, 210, 0.35)" : "rgba(45, 45, 45, 0.45)";
		bCtx.fillRect(0, y, size, h);
	}

	// Craggy diagonal fracture lines
	aCtx.strokeStyle = "rgba(20, 26, 35, 0.4)";
	bCtx.strokeStyle = "rgba(20, 20, 20, 0.65)";
	for (let i = 0; i < 18; i += 1) {
		const x0 = hash2d(i, 31, 99) * size;
		const y0 = hash2d(i, 37, 99) * size;
		const x1 = x0 + (hash2d(i, 41, 99) - 0.5) * 90;
		const y1 = y0 + (hash2d(i, 43, 99) - 0.5) * 70;
		aCtx.lineWidth = 1.5;
		aCtx.beginPath();
		aCtx.moveTo(x0, y0);
		aCtx.lineTo(x1, y1);
		aCtx.stroke();

		bCtx.lineWidth = 2;
		bCtx.beginPath();
		bCtx.moveTo(x0, y0);
		bCtx.lineTo(x1, y1);
		bCtx.stroke();
	}

	rockCache = {
		map: finalizeTexture(albedoCanvas, 2, 2, true),
		bumpMap: finalizeTexture(bumpCanvas, 2, 2, false),
		normalMap: createNormalMapFromHeight(bumpCanvas, 3.4, 2, 2),
	};
	return rockCache;
}

/**
 * Procedural weathered alpine cedar wood planks for chalets, gantries, and launch ramps.
 */
export function getWoodTextures(): PbrTextureSet {
	if (woodCache) {
		return woodCache;
	}
	const size = 256;
	const [albedoCanvas, aCtx] = makeCanvas(size, size);
	const [bumpCanvas, bCtx] = makeCanvas(size, size);

	aCtx.fillStyle = "#9d6840";
	aCtx.fillRect(0, 0, size, size);
	bCtx.fillStyle = "#909090";
	bCtx.fillRect(0, 0, size, size);

	const plankCount = 8;
	const plankH = size / plankCount;
	for (let p = 0; p < plankCount; p += 1) {
		const y = p * plankH;
		const tint = (hash2d(p, 5, 73) - 0.5) * 26;
		aCtx.fillStyle = `rgb(${Math.round(157 + tint)}, ${Math.round(104 + tint * 0.7)}, ${Math.round(64 + tint * 0.5)})`;
		aCtx.fillRect(0, y, size, plankH - 2);

		// Fine horizontal wood grain streaks
		for (let g = 0; g < 12; g += 1) {
			const gy = y + hash2d(p, g, 77) * (plankH - 3);
			aCtx.fillStyle = "rgba(58, 32, 16, 0.16)";
			aCtx.fillRect(0, gy, size, 1.5);
			bCtx.fillStyle = "rgba(115, 115, 115, 0.35)";
			bCtx.fillRect(0, gy, size, 1.5);
		}

		// Plank seam
		aCtx.fillStyle = "rgba(38, 22, 12, 0.75)";
		aCtx.fillRect(0, y + plankH - 2, size, 2);
		bCtx.fillStyle = "rgba(25, 25, 25, 0.85)";
		bCtx.fillRect(0, y + plankH - 2, size, 2);
	}

	woodCache = {
		map: finalizeTexture(albedoCanvas, 1, 1, true),
		bumpMap: finalizeTexture(bumpCanvas, 1, 1, false),
		normalMap: createNormalMapFromHeight(bumpCanvas, 2.6, 1, 1),
	};
	return woodCache;
}

/**
 * Seamless tileable multi-wave water ripple normal map for animated Pantanal lakes & floodwaters.
 */
export function getWaterNormalTexture(): THREE.CanvasTexture {
	if (waterNormalCache) {
		return waterNormalCache;
	}
	const size = 256;
	const [heightCanvas, ctx] = makeCanvas(size, size);
	const img = ctx.createImageData(size, size);
	const data = img.data;
	const tau = Math.PI * 2;

	for (let y = 0; y < size; y += 1) {
		const v = y / size;
		for (let x = 0; x < size; x += 1) {
			const u = x / size;
			// Seamless periodic multi-directional ripples
			const w1 = Math.sin(u * tau * 4 + v * tau * 2) * 0.35;
			const w2 = Math.cos(u * tau * 3 - v * tau * 5) * 0.3;
			const w3 = Math.sin(u * tau * 8 + v * tau * 7) * 0.2;
			const w4 = Math.cos(u * tau * 12 - v * tau * 9) * 0.15;
			const val = Math.max(
				0,
				Math.min(255, Math.round((0.5 + (w1 + w2 + w3 + w4) * 0.45) * 255)),
			);
			const idx = (y * size + x) * 4;
			data[idx] = val;
			data[idx + 1] = val;
			data[idx + 2] = val;
			data[idx + 3] = 255;
		}
	}
	ctx.putImageData(img, 0, 0);
	waterNormalCache = createNormalMapFromHeight(heightCanvas, 2.4, 4, 2);
	return waterNormalCache;
}

/**
 * High-visibility reflective yellow/black hazard stripes for road barriers.
 */
export function getHazardStripeTexture(): THREE.CanvasTexture {
	if (hazardCache) {
		return hazardCache;
	}
	const size = 256;
	const [canvas, ctx] = makeCanvas(size, size);
	ctx.fillStyle = "#facc15";
	ctx.fillRect(0, 0, size, size);

	ctx.fillStyle = "#0f172a";
	const stripeW = 36;
	for (let x = -size; x < size * 2; x += stripeW * 2) {
		ctx.beginPath();
		ctx.moveTo(x, 0);
		ctx.lineTo(x + stripeW, 0);
		ctx.lineTo(x + stripeW - size * 0.65, size);
		ctx.lineTo(x - size * 0.65, size);
		ctx.closePath();
		ctx.fill();
	}

	// Subtle weathered scratches
	ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
	ctx.lineWidth = 2;
	for (let i = 0; i < 14; i += 1) {
		const y = hash2d(i, 2, 19) * size;
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(size, y + (hash2d(i, 4, 19) - 0.5) * 14);
		ctx.stroke();
	}

	hazardCache = finalizeTexture(canvas, 1, 1, true);
	return hazardCache;
}

/**
 * Fine skateboard grip tape bump texture.
 */
export function getGripTapeTexture(): THREE.CanvasTexture {
	if (gripTapeCache) {
		return gripTapeCache;
	}
	const size = 128;
	const [canvas, ctx] = makeCanvas(size, size);
	const img = ctx.createImageData(size, size);
	for (let i = 0; i < size * size; i += 1) {
		const v = Math.floor(80 + hash2d(i % size, Math.floor(i / size), 31) * 150);
		img.data[i * 4] = v;
		img.data[i * 4 + 1] = v;
		img.data[i * 4 + 2] = v;
		img.data[i * 4 + 3] = 255;
	}
	ctx.putImageData(img, 0, 0);
	gripTapeCache = finalizeTexture(canvas, 2, 4, false);
	return gripTapeCache;
}

/**
 * Creates a procedural alpine sky/snow/sun IBL environment texture using PMREMGenerator
 * so metallic trucks, clearcoat car paint, and reflective visors shimmer realistically.
 */
export function createAlpineEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
	const pmrem = new THREE.PMREMGenerator(renderer);
	pmrem.compileEquirectangularShader();

	const envScene = new THREE.Scene();

	// Sky dome with zenith-to-horizon-to-snow-ground gradient
	const domeGeo = new THREE.SphereGeometry(50, 24, 16);
	const domeMat = new THREE.ShaderMaterial({
		side: THREE.BackSide,
		uniforms: {
			topColor: { value: new THREE.Color(0x1f6fd8) },
			horizonColor: { value: new THREE.Color(0xcceeff) },
			groundColor: { value: new THREE.Color(0x526378) },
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
					? mix(horizonColor, topColor, pow(h, 0.55))
					: mix(horizonColor, groundColor, pow(-h, 0.45));
				gl_FragColor = vec4(col, 1.0);
			}
		`,
	});
	envScene.add(new THREE.Mesh(domeGeo, domeMat));

	// Bright specular sun disc in the environment dome
	const sunDisc = new THREE.Mesh(
		new THREE.SphereGeometry(4.5, 16, 12),
		new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.5) }),
	);
	sunDisc.position.set(18, 28, -22);
	envScene.add(sunDisc);

	// Soft alpine snow bounce panel below
	const bouncePanel = new THREE.Mesh(
		new THREE.PlaneGeometry(40, 40),
		new THREE.MeshBasicMaterial({ color: 0xbfd9f2 }),
	);
	bouncePanel.rotation.x = -Math.PI / 2;
	bouncePanel.position.y = -12;
	envScene.add(bouncePanel);

	const envRT = pmrem.fromScene(envScene, 0.04);
	domeGeo.dispose();
	domeMat.dispose();
	pmrem.dispose();
	return envRT.texture;
}

/**
 * Generates a high-detail craggy rock geometry with deterministic vertex displacement.
 */
export function createDisplacedRockGeometry(
	radius: number,
	detail: number,
	seed: number,
): THREE.BufferGeometry {
	const geo = new THREE.IcosahedronGeometry(radius, detail);
	const pos = geo.attributes["position"];
	if (pos) {
		for (let i = 0; i < pos.count; i += 1) {
			const x = pos.getX(i);
			const y = pos.getY(i);
			const z = pos.getZ(i);
			const n1 = Math.sin(x * 2.7 + seed) * Math.cos(y * 2.3 - seed * 0.7);
			const n2 = Math.sin(z * 3.4 + seed * 1.3) * 0.5;
			const disp = 1 + (n1 + n2) * 0.14;
			pos.setXYZ(i, x * disp, y * disp, z * disp);
		}
		pos.needsUpdate = true;
		geo.computeVertexNormals();
	}
	return geo;
}

export function createStandardMaterial(
	color: THREE.ColorRepresentation,
	options: {
		roughness?: number;
		metalness?: number;
		map?: THREE.Texture;
		bumpMap?: THREE.Texture;
		bumpScale?: number;
		normalMap?: THREE.Texture;
		normalScale?: THREE.Vector2;
		roughnessMap?: THREE.Texture;
		emissive?: THREE.ColorRepresentation;
		emissiveIntensity?: number;
		transparent?: boolean;
		opacity?: number;
		side?: THREE.Side;
		flatShading?: boolean;
	} = {},
): THREE.MeshStandardMaterial {
	return new THREE.MeshStandardMaterial({
		color,
		roughness: options.roughness ?? 0.65,
		metalness: options.metalness ?? 0.05,
		map: options.map ?? null,
		bumpMap: options.bumpMap ?? null,
		bumpScale: options.bumpScale ?? 0.04,
		normalMap: options.normalMap ?? null,
		normalScale: options.normalScale ?? new THREE.Vector2(1, 1),
		roughnessMap: options.roughnessMap ?? null,
		emissive: options.emissive ?? 0x000000,
		emissiveIntensity: options.emissiveIntensity ?? 0,
		transparent: options.transparent ?? false,
		opacity: options.opacity ?? 1,
		side: options.side ?? THREE.FrontSide,
		flatShading: options.flatShading ?? false,
	});
}

export function createPhysicalMaterial(
	color: THREE.ColorRepresentation,
	options: {
		roughness?: number;
		metalness?: number;
		map?: THREE.Texture;
		normalMap?: THREE.Texture;
		normalScale?: THREE.Vector2;
		roughnessMap?: THREE.Texture;
		clearcoat?: number;
		clearcoatRoughness?: number;
		reflectivity?: number;
		transparent?: boolean;
		opacity?: number;
	} = {},
): THREE.MeshPhysicalMaterial {
	return new THREE.MeshPhysicalMaterial({
		color,
		roughness: options.roughness ?? 0.25,
		metalness: options.metalness ?? 0.2,
		map: options.map ?? null,
		normalMap: options.normalMap ?? null,
		normalScale: options.normalScale ?? new THREE.Vector2(1, 1),
		roughnessMap: options.roughnessMap ?? null,
		clearcoat: options.clearcoat ?? 0.85,
		clearcoatRoughness: options.clearcoatRoughness ?? 0.14,
		reflectivity: options.reflectivity ?? 0.9,
		transparent: options.transparent ?? false,
		opacity: options.opacity ?? 1,
	});
}

export function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
	obj.traverse((child) => {
		if (child instanceof THREE.Mesh) {
			child.castShadow = cast;
			child.receiveShadow = receive;
		}
	});
}

export function createContactShadow(width: number, length: number, opacity = 0.28): THREE.Mesh {
	if (!sharedShadowGeometry) {
		sharedShadowGeometry = new THREE.CircleGeometry(0.5, 20);
		sharedShadowGeometry.rotateX(-Math.PI / 2);
	}
	if (!sharedShadowMaterial) {
		sharedShadowMaterial = new THREE.MeshBasicMaterial({
			color: 0x090f1a,
			transparent: true,
			opacity,
			depthWrite: false,
		});
	}
	const mat =
		opacity === 0.28
			? sharedShadowMaterial
			: new THREE.MeshBasicMaterial({
					color: 0x090f1a,
					transparent: true,
					opacity,
					depthWrite: false,
				});
	const mesh = new THREE.Mesh(sharedShadowGeometry, mat);
	mesh.scale.set(width, 1, length);
	mesh.position.y = 0.025;
	return mesh;
}
