/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import Link from "next/link";
import BulletinSheet from "../components/bulletin-sheet";
import CandidateEntry from "../components/candidate-entry";
import SiteNavigation from "../components/site-navigation";
import "./landing.css";

/**
 * presents the simulator and puts access to score submission before sample data.
 */
export default function HomePage() {
	return (
		<main className="page-frame simulator-landing">
			<header className="masthead">
				<LinkBrand />
				<SiteNavigation />
			</header>
			<section aria-labelledby="page-title" className="simulator-opening">
				<div className="simulator-pitch">
					<h1 id="page-title">Simulador ENEM para Medicina UFPB</h1>
					<p className="opening-copy">
						Salve seus acertos, veja uma faixa de notas por área e compare sua
						posição com a de quem também quer estudar Medicina na UFPB.
					</p>
					<a className="simulator-how-link" href="#como-funciona">
						Como funciona <span aria-hidden="true">↓</span>
					</a>
				</div>
				<CandidateEntry />
			</section>
			<section aria-labelledby="como-funciona" className="simulator-process">
				<h2 id="como-funciona">Do gabarito ao resultado</h2>
				<ol>
					<li>
						<h3>Informe seus acertos</h3>
						<p>Preencha as quatro áreas e veja as faixas estimadas de nota.</p>
					</li>
					<li>
						<h3>Volte com as notas do ENEM</h3>
						<p>Salve as cinco notas oficiais, incluindo a de Redação.</p>
					</li>
					<li>
						<h3>Veja sua posição</h3>
						<p>Compare seus resultados com os de quem já participou.</p>
					</li>
				</ol>
			</section>
			<BulletinSheet />
			<footer className="site-footer">
				<p>
					Projeto independente de estudantes. Esta prévia usa dados sintéticos e
					não recebe inscrições. A classificação não é um resultado do SISU.
				</p>
				<Link href="/ufpb">Conheça o espaço UFPB</Link>
			</footer>
		</main>
	);
}

/**
 * renders the independent project wordmark without institutional symbols.
 */
function LinkBrand() {
	return (
		<Link aria-label="Medicina UFPB, início" className="wordmark" href="/">
			<span className="wordmark-mark" aria-hidden="true">
				M
			</span>
			<span>
				medicina
				<strong>ufpb</strong>
			</span>
		</Link>
	);
}
