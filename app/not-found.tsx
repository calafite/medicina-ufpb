/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import Link from "next/link";
import SiteFooter from "../components/site-footer";
import SiteHeader from "../components/site-header";

/**
 * explains a wrong address and offers the main task.
 * @returns the not-found page.
 */
export default function NotFoundPage() {
	return (
		<div className="page">
			<SiteHeader />
			<main className="standing">
				<h1>Esta página não existe</h1>
				<p>
					O endereço pode ter mudado. <Link href="/">Volte ao simulador</Link>.
				</p>
			</main>
			<SiteFooter />
		</div>
	);
}
