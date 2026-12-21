/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import type { LeaderboardPage, Phase } from "../lib/client/applicant-contract";
import { formatHundredths } from "../lib/client/applicant-contract";

/**
 * displays only anonymous rank rows, actual sample size, and bounded paging.
 * @param props the selected phase, page state, loading state, and page action
 * @returns a session-limited identity-free member leaderboard
 */
export default function ApplicantLeaderboard({
	phase,
	page,
	isLoading,
	error,
	onPageChange,
}: {
	phase: Phase;
	page: LeaderboardPage | null;
	isLoading: boolean;
	error: string;
	onPageChange: (nextPage: number) => void;
}) {
	const totalPages = page
		? Math.max(1, Math.ceil(page.sampleSize / page.pageSize))
		: 1;
	const title =
		phase === "counts" ? "Classificação estimada" : "Classificação oficial";
	const scoreLabel =
		phase === "counts" ? "Média estimada" : "Média das notas oficiais";

	return (
		<section
			aria-labelledby="leaderboard-title"
			className="leaderboard-section"
		>
			<h2 id="leaderboard-title">{title}</h2>
			<p className="leaderboard-disclosure">
				Lista privada e anônima. Apenas sua própria linha é marcada; nenhum nome
				ou resultado por área de outras pessoas aparece aqui.
			</p>
			{isLoading ? (
				<output aria-live="polite" className="form-message">
					Carregando a página da classificação…
				</output>
			) : error ? (
				<p aria-live="polite" className="form-message is-error" role="alert">
					{error}
				</p>
			) : page ? (
				<>
					<p className="leaderboard-count">
						{page.sampleSize}{" "}
						{page.sampleSize === 1 ? "participante" : "participantes"}
					</p>
					{page.rows.length === 0 ? (
						<output aria-live="polite" className="empty-state">
							{phase === "counts"
								? "Nenhuma estimativa elegível nesta etapa. Suas contagens continuam salvas."
								: "Nenhum resultado oficial elegível nesta etapa."}
						</output>
					) : (
						<div className="table-wrap leaderboard-table-wrap">
							<table className="leaderboard-table">
								<caption>
									{title} · página {page.page} de {totalPages}
								</caption>
								<thead>
									<tr>
										<th scope="col">Posição</th>
										<th scope="col">Participante</th>
										<th scope="col">{scoreLabel}</th>
									</tr>
								</thead>
								<tbody>
									{page.rows.map((row, index) => (
										<tr
											className={row.isMine ? "is-mine" : undefined}
											key={`${page.page}-${index}-${row.rank}`}
										>
											<th scope="row">{row.rank}</th>
											<td>
												{row.isMine ? (
													<strong>Você</strong>
												) : (
													"Participante anônimo"
												)}
											</td>
											<td>{formatHundredths(row.score)}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
					<nav aria-label="Páginas da classificação" className="pagination">
						<button
							className="button-secondary"
							disabled={isLoading || page.page <= 1}
							onClick={() => onPageChange(page.page - 1)}
							type="button"
						>
							Página anterior
						</button>
						<p aria-live="polite">
							Página {page.page} de {totalPages}
						</p>
						<button
							className="button-secondary"
							disabled={isLoading || page.page >= totalPages}
							onClick={() => onPageChange(page.page + 1)}
							type="button"
						>
							Próxima página
						</button>
					</nav>
				</>
			) : (
				<output aria-live="polite" className="empty-state">
					Salve resultados válidos para consultar a classificação da etapa.
				</output>
			)}
		</section>
	);
}
