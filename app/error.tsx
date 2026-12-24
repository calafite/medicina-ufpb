/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

/**
 * reports a page failure without technical details.
 * @param props action that renders the page again.
 * @returns the error page with a retry control.
 */
export default function ErrorPage({ reset }: { reset: () => void }) {
	return (
		<main className="page">
			<section className="standing">
				<h1>O site não conseguiu carregar esta página</h1>
				<p>Seus dados estão salvos. Espere um pouco e tente de novo.</p>
				<p>
					<button className="button" onClick={reset} type="button">
						Tentar de novo
					</button>
				</p>
			</section>
		</main>
	);
}
