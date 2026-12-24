/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { SpineScene } from "../lib/client/spine-scene";

/**
 * shows the spine and moves its ember vertebra with the score level.
 * a still image stays in place until WebGL paints, or for good without it.
 * @param props level from zero to one, or null before an estimate.
 * @returns the illustration.
 */
export default function Spine({ level }: { level: number | null }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const sceneRef = useRef<SpineScene | null>(null);
	const [isReady, setIsReady] = useState(false);

	useEffect(() => {
		let isMounted = true;

		/** loads the 3D code after the page is already usable. */
		async function mount(): Promise<void> {
			const { createSpine } = await import("../lib/client/spine-scene");
			if (!isMounted || !canvasRef.current) return;
			sceneRef.current = createSpine(canvasRef.current);
			setIsReady(true);
		}

		mount().catch(() => setIsReady(false));
		return () => {
			isMounted = false;
			sceneRef.current?.dispose();
			sceneRef.current = null;
		};
	}, []);

	useEffect(() => {
		if (isReady) sceneRef.current?.setLevel(level);
	}, [isReady, level]);

	return (
		<div className="spine" data-ready={isReady}>
			{/* biome-ignore lint/performance/noImgElement: small static fallback */}
			<img
				alt="Coluna vertebral em concreto com uma vértebra cor de brasa"
				height={1240}
				src="/spine.webp"
				width={306}
			/>
			<canvas ref={canvasRef} />
		</div>
	);
}
