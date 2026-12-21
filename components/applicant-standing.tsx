/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import type { ApplicantStanding as ApplicantStandingData } from "../lib/client/applicant-contract";
import { formatHundredths } from "../lib/client/applicant-contract";

const AREA_LABELS = ["Linguagens", "Humanas", "Natureza", "Matemática"];

/**
 * displays an own rank only when its selected source is eligible and separate.
 * count estimates, historical essay context, and official results have distinct
 * labels; the redação context never represents a personal essay mark.
 * @param props the validated standing for the caller's selected phase
 * @returns the applicant's own result, range context, and demo boundary
 */
export default function ApplicantStanding({
	standing,
}: {
	standing: ApplicantStandingData;
}) {
	const { estimate } = standing;
	const canShowRank =
		standing.rank !== null &&
		standing.score !== null &&
		standing.boundary !== null &&
		(standing.phase === "scores" || estimate !== null);
	const boundary =
		standing.boundary === "inconclusive"
			? "Empate na linha demonstrativa: resultado inconclusivo."
			: standing.boundary === "clear"
				? `Linha demonstrativa: posição ${standing.demoSeatLine}.`
				: "";

	return (
		<section aria-labelledby="standing-title" className="standing-result">
			<h2 id="standing-title">Sua posição demonstrativa</h2>
			{canShowRank ? (
				<p className="standing-rank">
					Posição {standing.rank} de {standing.cohortSize} participantes
				</p>
			) : (
				<p className="empty-state">
					{standing.phase === "counts"
						? "Sua contagem foi salva, mas não há estimativa compatível para classificar esta etapa. A entrada de notas oficiais continua disponível."
						: "Não há classificação oficial disponível para esta etapa."}
				</p>
			)}
			{canShowRank ? <p>{boundary}</p> : null}
			{standing.phase === "scores" && standing.counts === null ? (
				<p className="empty-state">
					Acertos por área não informados nesta etapa.
				</p>
			) : null}
			<p>
				Esta comparação é fictícia; não é resultado oficial nem previsão de
				aprovação.
			</p>
			{standing.phase === "counts" ? (
				<EstimatePanel estimate={estimate} />
			) : null}
		</section>
	);
}

/**
 * presents four objective-area ranges and a separate historical essay context.
 * unavailable values are stated plainly and never fabricated.
 * @param props the validated estimate or unavailable state
 * @returns labeled estimates and the optional non-personal Redação reference
 */
function EstimatePanel({
	estimate,
}: {
	estimate: ApplicantStandingData["estimate"];
}) {
	if (!estimate) {
		return (
			<section aria-labelledby="estimate-title" className="estimate-panel">
				<h3 id="estimate-title">Estimativa sintética por área</h3>
				<output aria-live="polite" className="empty-state">
					Estimativa indisponível para esta contagem. Nenhum valor foi
					presumido.
				</output>
				<section
					aria-labelledby="essay-context-title"
					className="essay-context"
				>
					<h4 id="essay-context-title">Contexto histórico da Redação</h4>
					<p className="empty-state">Contexto histórico não disponível.</p>
					<p className="essay-disclosure">
						Sem uma faixa publicada, nenhuma nota pessoal é presumida. Este
						contexto não estima sua redação e não entra na classificação
						estimada.
					</p>
				</section>
			</section>
		);
	}

	return (
		<section aria-labelledby="estimate-title" className="estimate-panel">
			<h3 id="estimate-title">Estimativa sintética por área</h3>
			<p className="estimate-calibration">
				Calibração {estimate.calibrationVersion} · fonte sintética
			</p>
			<p className="estimate-note">
				Medianas e faixas P10–P90 observadas. Não são notas oficiais nem
				intervalos de confiança.
			</p>
			<ul className="estimate-list">
				{estimate.areas.map((area, index) => (
					<li key={AREA_LABELS[index]}>
						<span>{AREA_LABELS[index]}: </span>
						<strong>{formatHundredths(area.median)}</strong>
						<span>
							{" · P10 "}
							{formatHundredths(area.p10)}
							{" · P90 "}
							{formatHundredths(area.p90)}
						</span>
					</li>
				))}
			</ul>
			<section aria-labelledby="essay-context-title" className="essay-context">
				<h4 id="essay-context-title">Contexto histórico da Redação</h4>
				{estimate.essayContext ? (
					<>
						<p className="estimate-calibration">
							Faixa sintética de referência histórica
						</p>
						<p>
							Mediana {formatHundredths(estimate.essayContext.median)} · P10{" "}
							{formatHundredths(estimate.essayContext.p10)} · P90{" "}
							{formatHundredths(estimate.essayContext.p90)}
						</p>
					</>
				) : (
					<p className="empty-state">Contexto histórico não disponível.</p>
				)}
				<p className="essay-disclosure">
					Esta faixa descreve um histórico agregado. Não estima sua redação
					pessoal e não entra na classificação estimada.
				</p>
			</section>
		</section>
	);
}
