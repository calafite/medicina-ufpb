/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type GalleryImage = {
	id: string;
	alt: string;
	mediaType: "image/webp";
	data: string;
};

/**
 * loads published photos and distinguishes loading, empty, and failure states.
 * only bounded sanitized gallery records are rendered; no local photos are made up.
 * @returns the public photo gallery with retry and accessible image descriptions
 */
export default function PublicGallery() {
	const [images, setImages] = useState<GalleryImage[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [hasError, setHasError] = useState(false);

	/**
	 * starts the first gallery request and aborts it when the route unmounts.
	 * @returns the request cleanup action used by the effect
	 */
	function loadOnMount() {
		const controller = new AbortController();
		void refreshGallery(controller.signal);
		return function abortGalleryRequest() {
			controller.abort();
		};
	}

	useEffect(loadOnMount, []);

	/**
	 * fetches the public sanitized list and updates visible request states.
	 * errors expose a recovery action without leaking response contents.
	 * @param signal the optional route-lifecycle cancellation signal
	 * @returns nothing
	 */
	async function refreshGallery(signal?: AbortSignal) {
		setIsLoading(true);
		setHasError(false);
		try {
			const response = await fetch("/api/gallery", { signal });
			if (response.status !== 200) {
				throw new Error("gallery unavailable");
			}
			const payload: unknown = await response.json();
			if (!isGalleryPayload(payload)) {
				throw new Error("gallery invalid");
			}
			setImages(payload);
		} catch {
			if (signal?.aborted) {
				return;
			}
			setImages([]);
			setHasError(true);
		} finally {
			if (!signal?.aborted) {
				setIsLoading(false);
			}
		}
	}

	/**
	 * retries a failed gallery read using the same bounded response validation.
	 * @returns nothing
	 */
	function handleRetry() {
		void refreshGallery();
	}

	return (
		<section aria-labelledby="gallery-title" className="gallery-section">
			<h1 id="gallery-title">Espaço UFPB</h1>
			<p className="page-intro">
				Fotos publicadas por estudantes autorizados, acompanhadas de descrições
				acessíveis. Esta página não usa imagens de arquivo.
			</p>
			{isLoading ? (
				<output aria-live="polite" className="gallery-status">
					Carregando imagens publicadas…
				</output>
			) : hasError ? (
				<div className="gallery-error" role="alert">
					<p>A galeria não pôde ser carregada. Tente novamente.</p>
					<button
						className="button-secondary"
						onClick={handleRetry}
						type="button"
					>
						Tentar carregar novamente
					</button>
				</div>
			) : images.length === 0 ? (
				<output aria-live="polite" className="empty-state">
					Ainda não há imagens publicadas.
				</output>
			) : (
				<ul className="gallery-grid">
					{images.map((image) => (
						<li key={image.id}>
							<figure>
								<div className="gallery-image">
									<Image
										alt={image.alt}
										fill
										loading="lazy"
										sizes="(max-width: 760px) 100vw, 50vw"
										src={`data:${image.mediaType};base64,${image.data}`}
										unoptimized
									/>
								</div>
								<figcaption>{image.alt}</figcaption>
							</figure>
						</li>
					))}
				</ul>
			)}
			<p className="gallery-disclosure">
				A iniciativa é independente e não representa a UFPB como instituição.
			</p>
		</section>
	);
}

/**
 * accepts only the bounded public response shape and sanitized WebP entries.
 * @param value the decoded gallery response candidate
 * @returns whether the response contains no more than twenty-five safe images
 */
function isGalleryPayload(value: unknown): value is GalleryImage[] {
	return (
		Array.isArray(value) &&
		value.length <= 25 &&
		value.every((entry) => isGalleryImage(entry))
	);
}

/**
 * validates one public image record without accepting uploader metadata.
 * @param value a decoded gallery entry
 * @returns whether identifier, caption, media type, and encoded bytes are valid
 */
function isGalleryImage(value: unknown): value is GalleryImage {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}
	const image = value as Record<string, unknown>;
	return (
		typeof image.id === "string" &&
		/^[a-f0-9]{24}$/.test(image.id) &&
		typeof image.alt === "string" &&
		image.alt.trim().length >= 5 &&
		image.alt.length <= 180 &&
		image.mediaType === "image/webp" &&
		typeof image.data === "string" &&
		image.data.length > 0 &&
		image.data.length <= 2_800_000 &&
		/^[A-Za-z0-9+/]+={0,2}$/.test(image.data)
	);
}
