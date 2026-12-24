/*
 * author: Walter Linhares
 * created: 2026-12-21
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import { getMember } from "../../lib/server/auth";
import { listPhotos } from "../../lib/server/photos";

export const metadata: Metadata = { title: "Vida na UFPB" };
export const dynamic = "force-dynamic";

/**
 * shows campus photos published by veterans.
 * @returns the public gallery.
 */
export default async function CampusPage() {
	const [photos, member] = await Promise.all([
		listPhotos(),
		headers().then(getMember),
	]);
	return (
		<div className="page">
			<SiteHeader username={member?.username} />
			<main>
				<section className="standing">
					<h1>Vida na UFPB</h1>
					<p>O curso de Medicina visto por quem já está nele.</p>
				</section>
				{photos.length === 0 ? (
					<p className="empty">
						Os veteranos ainda não publicaram fotos. Volte em breve.
					</p>
				) : (
					<div className="gallery">
						{photos.map((photo) => (
							<figure key={photo.id}>
								{/* biome-ignore lint/performance/noImgElement: already resized by the server */}
								<img
									alt={photo.caption}
									height={photo.height}
									loading="lazy"
									src={`/api/photos/${photo.id}`}
									width={photo.width}
								/>
								<figcaption>{photo.caption}</figcaption>
							</figure>
						))}
					</div>
				)}
			</main>
			<SiteFooter />
		</div>
	);
}
