/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import Link from "next/link";

/**
 * provides direct navigation among the public bulletin sections.
 * @returns the primary navigation with accessible route names
 */
export default function SiteNavigation() {
	return (
		<nav aria-label="Navegação principal" className="site-nav">
			<Link href="/#entrar">Simulador</Link>
			<Link href="/ufpb">UFPB</Link>
			<Link href="/veteranos">Veteranos</Link>
		</nav>
	);
}
