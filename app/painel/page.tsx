/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccount } from "../../components/account-actions";
import ResultForm from "../../components/result-form";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import { describeGap, formatPoints, formatRange } from "../../lib/enem";
import { getMember } from "../../lib/server/auth";
import { type Board, readBoard, type Standing } from "../../lib/server/results";
import { getSettings } from "../../lib/server/settings";

export const metadata: Metadata = { title: "Meu resultado" };

/**
 * shows the applicant's average, position, and the public ranking.
 * @param props query with the selected kind of average.
 * @returns the member page, or a redirect for other visitors.
 */
export default async function MemberPage({
	searchParams,
}: {
	searchParams: Promise<{ nota?: string }>;
}) {
	const member = await getMember(await headers());
	if (!member) redirect("/entrar");
	if (member.role === "veteran") redirect("/veteranos");
	const phase = (await searchParams).nota === "oficial" ? "scores" : "counts";
	const { years } = getSettings();
	const year = years[0] ?? new Date().getFullYear();
	const board = await readBoard(year, phase, member.userId);
	return (
		<div className="page">
			<SiteHeader username={member.username} />
			<main>
				<nav aria-label="Tipo de média" className="tabs">
					<Link
						aria-current={phase === "counts" ? "page" : undefined}
						href="/painel"
					>
						Estimativas
					</Link>
					<Link
						aria-current={phase === "scores" ? "page" : undefined}
						href="/painel?nota=oficial"
					>
						Notas oficiais
					</Link>
				</nav>
				<StandingSummary
					isOfficial={phase === "scores"}
					mine={board.mine}
					total={board.total}
				/>
				<div className="split">
					<Ranking board={board} year={year} />
					<section>
						<h2>Atualizar resultado</h2>
						<ResultForm key={phase} phase={phase} years={years} />
						<DeleteAccount />
					</section>
				</div>
			</main>
			<SiteFooter />
		</div>
	);
}

/**
 * states the member's position and distance to the last cutoff.
 * @param props own result, number of results, and kind of average.
 * @returns the page heading with its explanation.
 */
function StandingSummary({
	mine,
	total,
	isOfficial,
}: {
	mine: Standing | null;
	total: number;
	isOfficial: boolean;
}) {
	if (!mine) {
		return (
			<section className="standing">
				<h1>Você ainda não está nesta lista</h1>
				<p>
					{isOfficial
						? "Quando o Inep publicar sua nota, informe as cinco provas ao lado do ranking."
						: "Informe seus acertos para ver a média estimada e sua posição."}
				</p>
			</section>
		);
	}
	return (
		<section className="standing">
			<h1>
				{mine.rank}º de {total}, com {formatPoints(mine.averageHundredths)}
			</h1>
			<p>
				Você está {describeGap(mine.averageHundredths)} da ampla concorrência.{" "}
				{describeRange(mine)}
			</p>
		</section>
	);
}

/**
 * explains how far the official average may be from an estimate.
 * @param mine own result.
 * @returns one sentence that names the assumption behind the range.
 */
function describeRange(mine: Standing): string {
	if (!mine.rangeHundredths) {
		return "Esta é a média das suas cinco notas oficiais.";
	}
	const range = formatRange(mine.rangeHundredths);
	return mine.usesEssay
		? `Se a redação vier como você espera, a média oficial deve ficar entre ${range}.`
		: `Sem a redação, a média oficial pode ficar entre ${range}. Informe a nota que você espera para estreitar.`;
}

/**
 * lists public names and averages from best to worst.
 * @param props ranking and its ENEM year.
 * @returns the ranking table or an invitation when it is empty.
 */
function Ranking({ board, year }: { board: Board; year: number }) {
	return (
		<section>
			<h2>Ranking do ENEM {year}</h2>
			{board.rows.length === 0 ? (
				<p className="hint">Ninguém informou este resultado ainda.</p>
			) : (
				<table>
					<thead>
						<tr>
							<th scope="col">Posição</th>
							<th scope="col">Usuário</th>
							<th className="number" scope="col">
								Média
							</th>
						</tr>
					</thead>
					<tbody>
						{board.rows.map((row) => (
							<tr
								aria-current={row.isMine ? "true" : undefined}
								key={row.username}
							>
								<td>{row.rank}º</td>
								<td>{row.isMine ? `${row.username} (você)` : row.username}</td>
								<td className="number">
									{formatPoints(row.averageHundredths)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
			{board.total > board.rows.length ? (
				<p className="hint">
					Mostrando os {board.rows.length} primeiros de {board.total}.
				</p>
			) : null}
			<p className="hint">
				Só entra aqui quem se cadastrou. O resultado do SiSU depende de todos os
				inscritos e da sua modalidade.
			</p>
		</section>
	);
}
