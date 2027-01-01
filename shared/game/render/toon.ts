import * as THREE from "three";

let sharedGradientMap: THREE.DataTexture | null = null;
let sharedShadowMaterial: THREE.MeshBasicMaterial | null = null;
let sharedShadowGeometry: THREE.CircleGeometry | null = null;

/**
 * Shared 3-band crisp cel-shading ramp for Subway Surfers-inspired stylized lighting.
 */
export function getToonGradientMap(): THREE.DataTexture {
	if (sharedGradientMap) {
		return sharedGradientMap;
	}
	const colors = new Uint8Array([118, 118, 118, 255, 196, 196, 196, 255, 255, 255, 255, 255]);
	const texture = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
	texture.minFilter = THREE.NearestFilter;
	texture.magFilter = THREE.NearestFilter;
	texture.generateMipmaps = false;
	texture.colorSpace = THREE.NoColorSpace;
	texture.needsUpdate = true;
	sharedGradientMap = texture;
	return texture;
}

export function createToonMaterial(
	color: THREE.ColorRepresentation,
	options: {
		emissive?: THREE.ColorRepresentation;
		emissiveIntensity?: number;
		transparent?: boolean;
		opacity?: number;
		side?: THREE.Side;
	} = {},
): THREE.MeshToonMaterial {
	return new THREE.MeshToonMaterial({
		color,
		gradientMap: getToonGradientMap(),
		emissive: options.emissive ?? 0x000000,
		emissiveIntensity: options.emissiveIntensity ?? 0,
		transparent: options.transparent ?? false,
		opacity: options.opacity ?? 1,
		side: options.side ?? THREE.FrontSide,
	});
}

export function createContactShadow(width: number, length: number, opacity = 0.32): THREE.Mesh {
	if (!sharedShadowGeometry) {
		sharedShadowGeometry = new THREE.CircleGeometry(0.5, 16);
		sharedShadowGeometry.rotateX(-Math.PI / 2);
	}
	if (!sharedShadowMaterial) {
		sharedShadowMaterial = new THREE.MeshBasicMaterial({
			color: 0x0f172a,
			transparent: true,
			opacity,
			depthWrite: false,
		});
	}
	const mat =
		opacity === 0.32
			? sharedShadowMaterial
			: new THREE.MeshBasicMaterial({
					color: 0x0f172a,
					transparent: true,
					opacity,
					depthWrite: false,
				});
	const mesh = new THREE.Mesh(sharedShadowGeometry, mat);
	mesh.scale.set(width, 1, length);
	mesh.position.y = 0.03;
	return mesh;
}
