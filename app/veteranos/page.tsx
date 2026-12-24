/*
 * author: Walter Linhares
 * created: 2026-12-21
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { PhotoForm, RemovePhoto } from "../../components/photo-tools";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import VeteranGate from "../../components/veteran-gate";
import { formatPoints } from "../../lib/enem";
import {
	type ApplicantPage,
	listApplicants,
} from "../../lib/server/applicants";
import { getMember } from "../../lib/server/auth";
import { listPhotos } from "../../lib/server/photos";
import { getSettings } from "../../lib/server/settings";

export const metadata: Metadata = { title: "Veteranos" };

const DAY = new Intl.DateTimeFormat("pt-BR", {
	dateStyle: "short",
	timeZone: "America/Fortaleza",
});

/**
 * gives veterans the applicant contacts and the photo tools.
 * @param props query with the applicant page.
 * @returns the veteran page, or an entry page without data for other visitors.
 */
export default async function VeteranPage({
	searchParams,
}: {
	searchParams: Promise<{ pagina?: string }>;
}) {
	const member = await getMember(await headers());
	if (member?.role !== "veteran") {
		return <VeteranGate username={member?.username} />;
	}
	const requested = Number((await searchParams).pagina ?? "1");
	const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
	const year = getSettings().years[0] ?? new Date().getFullYear();
	const [applicants, photos] = await Promise.all([
		listApplicants(year, page),
		listPhotos(),
	]);
	return (
		<div className="page">
			<SiteHeader username={member.username} />
			<main>
				<section className="standing">
					<h1>
						{applicants.total}{" "}
						{applicants.total === 1 ? "pessoa inscrita" : "pessoas inscritas"}
					</h1>
					<p>
						Estes contatos são privados. Use apenas para os projetos da turma.
					</p>
				</section>
				<ApplicantTable applicants={applicants} page={page} />
				<section className="split photo-desk">
					<div>
						<h2>Fotos publicadas</h2>
						{photos.length === 0 ? (
							<p className="hint">
								Nenhuma ainda. A primeira aparece em Vida na UFPB.
							</p>
						) : (
							<ul className="photo-list">
								{photos.map((photo) => (
									<li key={photo.id}>
										{/* biome-ignore lint/performance/noImgElement: already resized by the server */}
										<img
											alt=""
											height={photo.height}
											loading="lazy"
											src={`/api/photos/${photo.id}`}
											width={photo.width}
										/>
										<span>{photo.caption}</span>
										<RemovePhoto caption={photo.caption} id={photo.id} />
									</li>
								))}
							</ul>
						)}
					</div>
					<div>
						<h2>Publicar foto</h2>
						<PhotoForm />
					</div>
				</section>
			</main>
			<SiteFooter />
		</div>
	);
}

/**
 * lists contacts and averages, newest registration first.
 * @param props one applicant page and its number.
 * @returns the table with page links.
 */
function ApplicantTable({
	applicants,
	page,
}: {
	applicants: ApplicantPage;
	page: number;
}) {
	if (applicants.rows.length === 0) {
		return <p className="hint">Nenhum inscrito nesta página.</p>;
	}
	return (
		<section>
			<div className="table-scroll">
				<table>
					<thead>
						<tr>
							<th scope="col">Nome</th>
							<th scope="col">Usuário</th>
							<th scope="col">Contato</th>
							<th className="number" scope="col">
								Estimada
							</th>
							<th className="number" scope="col">
								Oficial
							</th>
							<th className="number" scope="col">
								Entrou em
							</th>
						</tr>
					</thead>
					<tbody>
						{applicants.rows.map((row) => (
							<tr key={row.userId}>
								<td>{row.fullName}</td>
								<td>{row.username}</td>
								<td>
									<a href={`mailto:${row.email}`}>{row.email}</a>
									<br />
									<a href={`tel:${row.phone.replace(/[^+\d]/g, "")}`}>
										{row.phone}
									</a>
								</td>
								<td className="number">{showAverage(row.averages.counts)}</td>
								<td className="number">{showAverage(row.averages.scores)}</td>
								<td className="number">{DAY.format(row.createdAt)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{applicants.pages > 1 ? (
				<nav aria-label="Páginas de inscritos" className="pager">
					{page > 1 ? (
						<Link href={`/veteranos?pagina=${page - 1}`}>Anterior</Link>
					) : null}
					<span>
						Página {page} de {applicants.pages}
					</span>
					{page < applicants.pages ? (
						<Link href={`/veteranos?pagina=${page + 1}`}>Próxima</Link>
					) : null}
				</nav>
			) : null}
		</section>
	);
}

/**
 * formats an optional average for a table cell.
 * @param hundredths average, when the applicant informed one.
 * @returns points or a plain absence label.
 */
function showAverage(hundredths: number | undefined): string {
	return hundredths === undefined ? "sem dado" : formatPoints(hundredths);
}
