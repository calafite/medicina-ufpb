/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** draws a concrete spine whose ember vertebra marks a score level. */

import {
	CapsuleGeometry,
	Color,
	CylinderGeometry,
	DirectionalLight,
	Group,
	HemisphereLight,
	InstancedMesh,
	LatheGeometry,
	MeshStandardMaterial,
	Object3D,
	PCFSoftShadowMap,
	PerspectiveCamera,
	Scene,
	TorusGeometry,
	Vector2,
	WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** controls one mounted drawing. */
export type SpineScene = {
	/** moves the ember vertebra; null leaves the whole spine in concrete. */
	setLevel(level: number | null): void;
	/** releases listeners and graphics memory. */
	dispose(): void;
};

const VERTEBRAE = 24;
const CONCRETE = new Color("#d6d4cf");
const EMBER = new Color("#e2450f");
const REST_ANGLE = -0.78;
const GIRTH = 1.42;
const SWING = 0.55;
const FIELD_OF_VIEW = 20;
const MAX_PIXEL_RATIO = 1.5;

/**
 * mounts the drawing and renders only after a size, level, or pointer change.
 * there is no permanent frame loop, so an idle page costs nothing.
 * @param canvas element sized by the stylesheet.
 * @returns controls owned by the caller, which must dispose them.
 * @throws when the browser has no WebGL.
 */
export function createSpine(canvas: HTMLCanvasElement): SpineScene {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = PCFSoftShadowMap;
	const { group, bones, height, dispose } = buildSpine();
	const scene = new Scene();
	scene.add(group, ...buildLights(height));
	const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 200);
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	let target = REST_ANGLE;
	let frame = 0;
	group.rotation.y = calm ? REST_ANGLE : REST_ANGLE - 0.7;

	/** eases toward the target angle and stops once the change is invisible. */
	function draw(): void {
		frame = 0;
		const distance = target - group.rotation.y;
		const settled = Math.abs(distance) < 0.002;
		group.rotation.y = settled ? target : group.rotation.y + distance * 0.09;
		renderer.render(scene, camera);
		if (!settled) requestDraw();
	}

	/** schedules at most one pending frame. */
	function requestDraw(): void {
		if (frame === 0) frame = requestAnimationFrame(draw);
	}

	/** matches the drawing buffer and camera distance to the element. */
	function resize(): void {
		const { clientWidth, clientHeight } = canvas;
		if (clientWidth === 0 || clientHeight === 0) return;
		renderer.setSize(clientWidth, clientHeight, false);
		camera.aspect = clientWidth / clientHeight;
		const half = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
		const tall = (height * 0.525) / half;
		const wide = 2.3 / (half * camera.aspect);
		camera.position.set(0, 0, Math.max(tall, wide));
		camera.updateProjectionMatrix();
		requestDraw();
	}

	/** turns the spine slightly toward the pointer. */
	function follow(event: PointerEvent): void {
		target = REST_ANGLE + (event.clientX / window.innerWidth - 0.5) * SWING;
		requestDraw();
	}

	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	if (!calm) window.addEventListener("pointermove", follow, { passive: true });
	return {
		setLevel(level) {
			paintLevel(bones, level);
			requestDraw();
		},
		dispose() {
			cancelAnimationFrame(frame);
			observer.disconnect();
			window.removeEventListener("pointermove", follow);
			dispose();
			renderer.dispose();
		},
	};
}

/**
 * colors one vertebra and returns the others to concrete.
 * @param bones instanced vertebrae from the lowest to the highest.
 * @param level position from zero to one, or null for none.
 */
function paintLevel(bones: InstancedMesh, level: number | null): void {
	const lit = level === null ? -1 : Math.round(level * (VERTEBRAE - 1));
	for (let index = 0; index < VERTEBRAE; index += 1) {
		bones.setColorAt(index, index === lit ? EMBER : CONCRETE);
	}
	if (bones.instanceColor) bones.instanceColor.needsUpdate = true;
}

/**
 * stacks shrinking vertebrae along the natural double curve of a spine.
 * instancing keeps the whole figure at two draw calls.
 * @returns the centered figure, its vertebrae, height, and cleanup.
 */
function buildSpine() {
	const boneShape = buildVertebra();
	const discShape = new CylinderGeometry(0.46, 0.46, 0.16, 28);
	discShape.scale(GIRTH, 1, GIRTH * 0.8);
	const boneMaterial = new MeshStandardMaterial({ roughness: 0.92 });
	const discMaterial = new MeshStandardMaterial({
		color: "#aaa7a1",
		roughness: 1,
	});
	const bones = new InstancedMesh(boneShape, boneMaterial, VERTEBRAE);
	const discs = new InstancedMesh(discShape, discMaterial, VERTEBRAE);
	const pose = new Object3D();
	let height = 0;
	for (let index = 0; index < VERTEBRAE; index += 1) {
		const progress = index / (VERTEBRAE - 1);
		const size = 1.12 - 0.58 * progress ** 0.85;
		const step = 0.78 * size;
		pose.position.set(0, height + step / 2, curveAt(progress));
		pose.rotation.set(tiltAt(progress), 0, 0);
		pose.scale.setScalar(size);
		pose.updateMatrix();
		bones.setMatrixAt(index, pose.matrix);
		pose.position.y = height;
		pose.updateMatrix();
		discs.setMatrixAt(index, pose.matrix);
		height += step;
	}
	paintLevel(bones, null);
	const group = new Group();
	for (const mesh of [bones, discs]) {
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		mesh.position.y = -height / 2;
		group.add(mesh);
	}
	return {
		group,
		bones,
		height,
		/** frees geometry and materials owned by this figure. */
		dispose() {
			for (const mesh of [bones, discs]) mesh.dispose();
			for (const shape of [boneShape, discShape]) shape.dispose();
			for (const material of [boneMaterial, discMaterial]) material.dispose();
		},
	};
}

/**
 * models one vertebra: a waisted body, an arch, and three processes.
 * @returns a single merged shape with its body at the origin.
 */
function buildVertebra() {
	const profile = [
		[0, -0.32],
		[0.46, -0.32],
		[0.5, -0.27],
		[0.42, 0],
		[0.5, 0.27],
		[0.46, 0.32],
		[0, 0.32],
	].map(([radius = 0, level = 0]) => new Vector2(radius, level));
	const body = new LatheGeometry(profile, 32);
	body.scale(1, 1, 0.8);
	const arch = new TorusGeometry(0.25, 0.12, 12, 24);
	arch.rotateX(Math.PI / 2);
	arch.translate(0, 0.04, -0.54);
	const wings = new CapsuleGeometry(0.1, 1.05, 6, 14);
	wings.rotateZ(Math.PI / 2);
	wings.translate(0, 0.04, -0.6);
	const spur = new CapsuleGeometry(0.1, 0.56, 6, 14);
	spur.scale(0.85, 1, 1.45);
	spur.rotateX(1.1);
	spur.translate(0, -0.08, -0.98);
	const parts = [body, arch, wings, spur];
	const merged = mergeGeometries(parts);
	for (const part of parts) part.dispose();
	merged.scale(GIRTH, 1, GIRTH);
	return merged;
}

/**
 * places the lower back forward, the chest back, and the neck forward.
 * @param progress position from the lowest to the highest vertebra.
 * @returns depth offset.
 */
function curveAt(progress: number): number {
	const swell = 0.85 - 0.35 * progress;
	return swell * Math.cos((2 * Math.PI * (progress - 0.15)) / 0.78);
}

/**
 * aligns each vertebra with the direction of the curve.
 * @param progress position from the lowest to the highest vertebra.
 * @returns rotation in radians.
 */
function tiltAt(progress: number): number {
	const step = 0.01;
	const slope = (curveAt(progress + step) - curveAt(progress - step)) / step;
	return Math.atan(slope / 28);
}

/**
 * lights the figure like a sculpture in a bright room.
 * @param height figure height, used to fit the shadow area.
 * @returns one soft fill and one shadow-casting key light.
 */
function buildLights(height: number) {
	const fill = new HemisphereLight("#ffffff", "#b9b4ab", 1.7);
	const key = new DirectionalLight("#fff8f0", 2.6);
	key.position.set(-6, 8, 9);
	key.castShadow = true;
	key.shadow.mapSize.set(1024, 1024);
	key.shadow.radius = 5;
	key.shadow.normalBias = 0.03;
	const reach = height * 0.6;
	Object.assign(key.shadow.camera, {
		left: -reach,
		right: reach,
		top: reach,
		bottom: -reach,
	});
	return [fill, key];
}
