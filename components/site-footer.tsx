/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import Link from "next/link";

/**
 * states who runs the site and links the veteran area.
 * @returns the page footer.
 */
export default function SiteFooter() {
	return (
		<footer className="site-footer">
			<p>
				Projeto independente de estudantes de Medicina da UFPB. Não é um serviço
				oficial da universidade nem do SiSU.
			</p>
			<Link href="/veteranos">Área dos veteranos</Link>
		</footer>
	);
}
