/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import Link from "next/link";
import PublicGallery from "../../components/public-gallery";

/**
 * serves published, sanitized gallery content and honest loading outcomes.
 * @returns the public UFPB gallery page with route navigation
 */
export default function UfpbPage() {
	return (
		<main className="page-frame inner-page">
			<header className="masthead">
				<Link aria-label="Medicina UFPB, início" className="wordmark" href="/">
					<span aria-hidden="true" className="wordmark-mark">
						M
					</span>
					<span>
						medicina<strong>ufpb</strong>
					</span>
				</Link>
				<nav aria-label="Navegação principal" className="site-nav">
					<Link href="/">Boletim</Link>
					<Link href="/candidato">Candidatura</Link>
					<Link href="/veteranos">Veteranos</Link>
				</nav>
			</header>
			<PublicGallery />
			<footer className="site-footer">
				<p>Prévia local com dados sintéticos e nenhuma imagem inventada.</p>
			</footer>
		</main>
	);
}
