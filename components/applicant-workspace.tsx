/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

import Link from "next/link";
import { useState } from "react";
import {
	buildApplicantSubmission,
	type LeaderboardPage,
	type Phase,
	parseApplicantStanding,
	parseLeaderboardPage,
	type ApplicantStanding as Standing,
} from "../lib/client/applicant-contract";
import ApplicantLeaderboard from "./applicant-leaderboard";
import ApplicantStanding from "./applicant-standing";

const COUNT_LABELS = ["Linguagens", "Humanas", "Natureza", "Matemática"];
const SCORE_LABELS = [...COUNT_LABELS, "Redação"];

/**
 * collects one source at a time and reads only the applicant's private result.
 * count and score values remain independent throughout their submissions.
 * @returns the candidate form, own standing, estimates, and private board
 */
export default function ApplicantWorkspace() {
	const [phase, setPhase] = useState<Phase>("counts");
	const [counts, setCounts] = useState(["", "", "", ""]);
	const [scores, setScores] = useState(["", "", "", "", ""]);
	const [standing, setStanding] = useState<Standing | null>(null);
	const [leaderboard, setLeaderboard] = useState<LeaderboardPage | null>(null);
	const [leaderboardError, setLeaderboardError] = useState("");
	const [message, setMessage] = useState("");
	const [hasError, setHasError] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [isLoadingBoard, setIsLoadingBoard] = useState(false);

	/**
	 * requests one bounded, anonymous page for the selected result source.
	 * @param selectedPhase the selected independent phase
	 * @param requestedPage the page requested within the API safety ceiling
	 * @returns nothing
	 */
	async function loadLeaderboard(selectedPhase: Phase, requestedPage: number) {
		setIsLoadingBoard(true);
		setLeaderboard(null);
		setLeaderboardError("");
		try {
			const response = await fetch(
				`/api/applicant/leaderboard?year=2026&phase=${selectedPhase}&page=${requestedPage}`,
			);
			if (response.status === 401) {
				setLeaderboardError(
					"Entre com um perfil de demonstração válido para consultar esta lista privada.",
				);
				return;
			}
			if (response.status !== 200) {
				setLeaderboardError(
					"A classificação desta etapa não está disponível. Tente novamente.",
				);
				return;
			}
			const result: unknown = await response.json();
			const nextPage = parseLeaderboardPage(result, requestedPage);
			if (!nextPage) {
				setLeaderboardError(
					"A resposta da classificação veio incompleta. Tente atualizar a etapa.",
				);
				return;
			}
			setLeaderboard(nextPage);
		} catch {
			setLeaderboardError(
				"Não foi possível carregar a classificação. Verifique a sessão e tente novamente.",
			);
		} finally {
			setIsLoadingBoard(false);
		}
	}

	/**
	 * changes phase without converting, copying, or clearing either input source.
	 * @param event the selected phase control event
	 * @returns nothing
	 */
	function handlePhaseChange(event: React.ChangeEvent<HTMLInputElement>) {
		const nextPhase = event.currentTarget.value;
		if (nextPhase !== "counts" && nextPhase !== "scores") {
			return;
		}
		setPhase(nextPhase);
		setStanding(null);
		setLeaderboard(null);
		setLeaderboardError("");
		setMessage("");
		setHasError(false);
	}

	/**
	 * stores one bounded objective count independently from supplied scores.
	 * @param event the count field change event
	 * @returns nothing
	 */
	function handleCountChange(event: React.ChangeEvent<HTMLInputElement>) {
		const index = Number(event.currentTarget.dataset.index);
		const value = event.currentTarget.value;
		setCounts((previous) => replaceValue(previous, index, value));
	}

	/**
	 * stores one official score without deriving it from an objective count.
	 * @param event the score field change event
	 * @returns nothing
	 */
	function handleScoreChange(event: React.ChangeEvent<HTMLInputElement>) {
		const index = Number(event.currentTarget.dataset.index);
		const value = event.currentTarget.value;
		setScores((previous) => replaceValue(previous, index, value));
	}

	/**
	 * saves a phase and refreshes only the caller's standing and anonymous board.
	 * each phase is validated and written without borrowing values from the other.
	 * @param event the submission form event
	 * @returns nothing
	 */
	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setIsSaving(true);
		setStanding(null);
		setLeaderboard(null);
		setLeaderboardError("");
		setMessage("");
		setHasError(false);

		const payload = buildApplicantSubmission(phase, counts, scores);
		if (!payload) {
			setIsSaving(false);
			setHasError(true);
			setMessage("Confira os valores da etapa selecionada e tente novamente.");
			return;
		}

		try {
			const saveResponse = await fetch("/api/applicant/submission", {
				method: "PUT",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(payload),
			});
			if (saveResponse.status !== 201) {
				throw new Error("submission unavailable");
			}
			const standingResponse = await fetch(
				`/api/applicant/standing?year=2026&phase=${phase}`,
			);
			if (standingResponse.status !== 200) {
				throw new Error("standing unavailable");
			}
			const result: unknown = await standingResponse.json();
			const nextStanding = parseApplicantStanding(result, phase);
			if (!nextStanding) {
				throw new Error("standing invalid");
			}

			setStanding(nextStanding);
			setMessage("Registro salvo para esta etapa de demonstração.");
			await loadLeaderboard(phase, 1);
		} catch {
			setHasError(true);
			setMessage(
				"Não foi possível salvar ou consultar sua posição. Tente novamente.",
			);
		} finally {
			setIsSaving(false);
		}
	}

	/**
	 * requests a page after guarding the selected phase's page action.
	 * @param requestedPage the one-based page selected in the member board
	 * @returns nothing
	 */
	function handlePageChange(requestedPage: number) {
		if (!Number.isInteger(requestedPage) || requestedPage < 1) {
			return;
		}
		void loadLeaderboard(phase, requestedPage);
	}

	const fields =
		phase === "counts"
			? COUNT_LABELS.map((label, index) => ({
					index,
					kind: "count" as const,
					label,
					value: counts[index] ?? "",
				}))
			: SCORE_LABELS.map((label, index) => ({
					index,
					kind: "score" as const,
					label,
					value: scores[index] ?? "",
				}));

	return (
		<main className="page-frame inner-page">
			<header className="masthead">
				<Link aria-label="Medicina UFPB, início" className="wordmark" href="/">
					<span aria-hidden="true" className="wordmark-mark">
						M
					</span>
					<span>
						medicina<strong>ufpb</strong>
					</span>
				</Link>
				<nav aria-label="Navegação principal" className="site-nav">
					<Link href="/">Boletim</Link>
					<Link href="/veteranos">Veteranos</Link>
					<Link href="/ufpb">UFPB</Link>
				</nav>
			</header>
			<section aria-labelledby="workspace-title" className="workspace">
				<h1 id="workspace-title">Meus resultados do ENEM</h1>
				<p className="page-intro">
					Prévia local com perfil sintético. Registre uma etapa por vez; acertos
					e notas oficiais ficam separados, sem completar nem estimar a outra
					etapa.
				</p>
				<form className="submission-form" onSubmit={handleSubmit}>
					<fieldset className="phase-fieldset">
						<legend>Etapa do ENEM 2026</legend>
						<label>
							<input
								checked={phase === "counts"}
								name="phase"
								onChange={handlePhaseChange}
								type="radio"
								value="counts"
							/>
							Acertos por área
						</label>
						<label>
							<input
								checked={phase === "scores"}
								name="phase"
								onChange={handlePhaseChange}
								type="radio"
								value="scores"
							/>
							Notas oficiais informadas
						</label>
					</fieldset>
					{phase === "scores" ? (
						<p className="field-note">
							As cinco notas oficiais são uma entrada separada.
						</p>
					) : null}
					<div className="score-fields">
						{fields.map((field) => (
							<label
								className="score-field"
								htmlFor={`${field.kind}-${field.index}`}
								key={`${field.kind}-${field.index}`}
							>
								<span>
									{field.kind === "score"
										? `${field.label} · nota oficial informada`
										: field.label}
								</span>
								<input
									data-index={field.index}
									id={`${field.kind}-${field.index}`}
									inputMode={field.kind === "score" ? "decimal" : "numeric"}
									max={
										field.kind === "count"
											? 45
											: field.index === SCORE_LABELS.length - 1
												? 1000
												: 1200
									}
									min={0}
									onChange={
										field.kind === "count"
											? handleCountChange
											: handleScoreChange
									}
									required
									step={field.kind === "score" ? 0.01 : 1}
									type="number"
									value={field.value}
								/>
								<span className="field-hint">
									{
										field.kind === "count"
											? "0 a 45 acertos"
											: field.index === SCORE_LABELS.length - 1
												? "0,00 a 1.000,00 pontos"
												: "0,00 a 1.200,00 pontos, teto sintético não oficial"
									}
								</span>
							</label>
						))}
					</div>
					<button className="button-primary" disabled={isSaving} type="submit">
						{isSaving
							? "Salvando…"
							: phase === "counts"
								? "Salvar acertos e ver posição"
								: "Salvar notas oficiais e ver posição"}
					</button>
					<p
						aria-live="polite"
						className={hasError ? "form-message is-error" : "form-message"}
						role={hasError ? "alert" : "status"}
					>
						{message}
					</p>
				</form>
				{standing ? <ApplicantStanding standing={standing} /> : null}
				<ApplicantLeaderboard
					error={leaderboardError}
					isLoading={isLoadingBoard}
					onPageChange={handlePageChange}
					page={leaderboard}
					phase={phase}
				/>
			</section>
			<footer className="site-footer">
				<p>
					Prévia local com dados sintéticos. Nenhuma posição é resultado
					oficial.
				</p>
			</footer>
		</main>
	);
}

/**
 * replaces one indexed input without changing the other source's values.
 * @param values the current field values
 * @param index the selected field index
 * @param value the new field text
 * @returns a fresh list with the selected field updated
 */
function replaceValue(
	values: string[],
	index: number,
	value: string,
): string[] {
	if (!Number.isInteger(index) || index < 0 || index >= values.length) {
		return values;
	}
	return values.map((current, currentIndex) =>
		currentIndex === index ? value : current,
	);
}
