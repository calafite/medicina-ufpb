/*
 * author: Walter Linhares
 * created: 2026-12-21
 * modified: 2026-12-24
 */

import Link from "next/link";
import Simulator from "../components/simulator";
import SiteFooter from "../components/site-footer";
import SiteHeader from "../components/site-header";
import { CUTOFF, formatPoints } from "../lib/enem";

/**
 * opens with the working simulator and leads into registration.
 * @returns the public landing page.
 */
export default function HomePage() {
	return (
		<div className="page">
			<SiteHeader />
			<main>
				<section className="hero">
					<div className="hero-copy">
						<h1>Dá para passar em Medicina na UFPB?</h1>
						<p>
							Conte seus acertos no ENEM, veja a média que a TRI deve te dar e
							descubra sua posição entre quem quer a mesma vaga.
						</p>
					</div>
					<Simulator />
				</section>
				<section className="facts">
					<h2>O que vale na UFPB</h2>
					<dl>
						<div>
							<dt>Média simples</dt>
							<dd>
								As quatro áreas e a redação têm peso 1. Nenhuma prova conta mais
								que outra.
							</dd>
						</div>
						<div>
							<dt>{formatPoints(CUTOFF.hundredths)} no último corte</dt>
							<dd>
								Menor média da ampla concorrência no {CUTOFF.edition}, para
								entrar no segundo semestre. Para o primeiro, foi{" "}
								{formatPoints(CUTOFF.firstSemesterHundredths)}. As cotas têm
								cortes próprios, mais baixos.
							</dd>
						</div>
						<div>
							<dt>8,5 milhões de provas</dt>
							<dd>
								A estimativa vem dos microdados do Inep de 2023 a 2025. Sabendo
								a redação, ela erra cerca de 10 pontos em média; sem ela, cerca
								de 25.
							</dd>
						</div>
					</dl>
				</section>
				<section className="closing">
					<h2>Quando a nota oficial sair, troque a estimativa por ela.</h2>
					<p>
						O ranking mostra só seu usuário e sua média. Estimativas e notas
						oficiais ficam em listas separadas.
					</p>
					<Link className="button" href="/cadastro">
						Criar conta
					</Link>
				</section>
			</main>
			<SiteFooter />
		</div>
	);
}
