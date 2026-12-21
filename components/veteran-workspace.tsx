/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

import { useState } from "react";
import { isOfficialScores } from "../lib/client/applicant-contract";

/** selects the independent count or official-score list. */
type Phase = "counts" | "scores";

/** represents one bounded synthetic record in a veteran list. */
type Submission = {
	profile: string;
	/** objective counts are null only when an official-score record lacks them. */
	counts: number[] | null;
	scores: number[] | null;
	rank: number | null;
	score: number | null;
};

const OBJECTIVE_SCORE_HUNDREDTHS_MAX = 120000;
const ESSAY_SCORE_HUNDREDTHS_MAX = 100000;
const COUNT_SCORE_SUM_MAX = OBJECTIVE_SCORE_HUNDREDTHS_MAX * 4;
const OFFICIAL_SCORE_SUM_MAX = COUNT_SCORE_SUM_MAX + ESSAY_SCORE_HUNDREDTHS_MAX;

/**
 * provides a veteran-only fixture login, bounded synthetic list, and upload form.
 * the server remains authoritative for both roles and write authorization; the
 * local secret is cleared after each attempt and never stored beyond component state.
 * @returns the veteran login and, after success, restricted demo tools
 */
export default function VeteranWorkspace() {
	const [secret, setSecret] = useState("");
	const [phase, setPhase] = useState<Phase>("counts");
	const [submissions, setSubmissions] = useState<Submission[]>([]);
	const [isAuthenticated, setIsAuthenticated] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [message, setMessage] = useState("");
	const [hasError, setHasError] = useState(false);
	const [image, setImage] = useState<File | null>(null);
	const [alt, setAlt] = useState("");
	const [rightsConfirmed, setRightsConfirmed] = useState(false);
	const [uploadMessage, setUploadMessage] = useState("");
	const [uploadError, setUploadError] = useState(false);

	/**
	 * updates the in-memory test secret field only.
	 * @param event the secret input change event
	 * @returns nothing
	 */
	function handleSecretChange(event: React.ChangeEvent<HTMLInputElement>) {
		setSecret(event.currentTarget.value);
	}

	/**
	 * changes the list phase without mixing its data with the other phase.
	 * @param event the phase selection event
	 * @returns nothing
	 */
	function handlePhaseChange(event: React.ChangeEvent<HTMLInputElement>) {
		setPhase(event.currentTarget.value as Phase);
		setSubmissions([]);
	}

	/**
	 * requests an image file while leaving image bytes in browser memory only.
	 * @param event the upload file selection event
	 * @returns nothing
	 */
	function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
		setImage(event.currentTarget.files?.item(0) ?? null);
	}

	/**
	 * updates the required rights attestation checkbox.
	 * @param event the checkbox change event
	 * @returns nothing
	 */
	function handleRightsChange(event: React.ChangeEvent<HTMLInputElement>) {
		setRightsConfirmed(event.currentTarget.checked);
	}

	/**
	 * starts the local veteran session and loads the chosen synthetic list.
	 * the secret is cleared on both success and failure and is never rendered back.
	 * @param event the veteran login form event
	 * @returns nothing
	 */
	async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setIsLoading(true);
		setMessage("");
		setHasError(false);
		setSubmissions([]);

		try {
			const response = await fetch("/api/demo/session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ kind: "veteran", secret }),
			});
			if (response.status !== 204) {
				throw new Error("session unavailable");
			}

			setIsAuthenticated(true);
			await loadSubmissions(phase);
			setMessage("Sessão local iniciada; lista sintética carregada.");
		} catch {
			setIsAuthenticated(false);
			setHasError(true);
			setMessage(
				"Não foi possível entrar ou carregar a lista. Verifique o ambiente local.",
			);
		} finally {
			setSecret("");
			setIsLoading(false);
		}
	}

	/**
	 * fetches and validates the selected veteran list without accepting extra fields.
	 * @param selectedPhase the exact list phase requested
	 * @returns nothing
	 */
	async function loadSubmissions(selectedPhase: Phase) {
		const response = await fetch(
			`/api/veteran/submissions?year=2026&phase=${selectedPhase}`,
		);
		if (response.status !== 200) {
			throw new Error("submissions unavailable");
		}
		const payload: unknown = await response.json();
		if (!isSubmissionPayload(payload, selectedPhase)) {
			throw new Error("submissions invalid");
		}
		setSubmissions(payload.submissions);
	}

	/**
	 * refreshes the authenticated list for the selected assessment phase.
	 * @param event the list refresh form event
	 * @returns nothing
	 */
	async function handleRefresh(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setIsLoading(true);
		setHasError(false);
		setMessage("");
		setSubmissions([]);
		try {
			await loadSubmissions(phase);
			setMessage("Lista sintética atualizada.");
		} catch {
			setHasError(true);
			setMessage("Não foi possível atualizar a lista. Tente novamente.");
		} finally {
			setIsLoading(false);
		}
	}

	/**
	 * sends one selected image with alt text and explicit rights confirmation.
	 * the request uses the exact multipart field names and lets the browser set
	 * the content boundary; no file data or caption is retained after the result.
	 * @param event the image upload form event
	 * @returns nothing
	 */
	async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setUploadMessage("");
		setUploadError(false);
		if (!image || !rightsConfirmed || alt.trim().length < 5) {
			setUploadError(true);
			setUploadMessage(
				"Escolha uma imagem, descreva-a e confirme os direitos.",
			);
			return;
		}

		const body = new FormData();
		body.set("image", image);
		body.set("alt", alt.trim());
		body.set("rightsConfirmed", "true");
		try {
			const response = await fetch("/api/veteran/gallery", {
				method: "POST",
				body,
			});
			if (response.status !== 201) {
				throw new Error("upload unavailable");
			}
			setUploadMessage("Imagem enviada para publicação na prévia local.");
			setImage(null);
			setAlt("");
			setRightsConfirmed(false);
		} catch {
			setUploadError(true);
			setUploadMessage(
				"Não foi possível enviar a imagem. Revise os dados e tente novamente.",
			);
		}
	}

	return (
		<main className="page-frame inner-page">
			<header className="masthead">
				<a aria-label="Medicina UFPB, início" className="wordmark" href="/">
					<span aria-hidden="true" className="wordmark-mark">
						M
					</span>
					<span>
						medicina<strong>ufpb</strong>
					</span>
				</a>
				<nav aria-label="Navegação principal" className="site-nav">
					<a href="/">Boletim</a>
					<a href="/candidato">Simulador</a>
					<a href="/ufpb">UFPB</a>
				</nav>
			</header>
			<section aria-labelledby="veteran-title" className="workspace">
				<h1 id="veteran-title">Área de veteranos</h1>
				<p className="page-intro">
					Ferramentas de teste para estudantes autorizados. O acesso real não
					está habilitado nesta prévia.
				</p>
				<form className="login-form" onSubmit={handleLogin}>
					<label htmlFor="veteran-secret">Senha de teste local</label>
					<input
						autoComplete="new-password"
						id="veteran-secret"
						name="veteran-local-secret"
						onChange={handleSecretChange}
						required
						type="password"
						value={secret}
					/>
					<button className="button-primary" disabled={isLoading} type="submit">
						{isLoading ? "Entrando…" : "Entrar e carregar lista"}
					</button>
					<p
						aria-live="polite"
						className={hasError ? "form-message is-error" : "form-message"}
						role={hasError ? "alert" : "status"}
					>
						{message}
					</p>
				</form>
				{isAuthenticated ? (
					<section
						aria-labelledby="submissions-title"
						className="veteran-tools"
					>
						<h2 id="submissions-title">Resultados sintéticos</h2>
						<form className="list-controls" onSubmit={handleRefresh}>
							<fieldset className="phase-fieldset">
								<legend>Etapa</legend>
								<label>
									<input
										checked={phase === "counts"}
										name="veteran-phase"
										onChange={handlePhaseChange}
										type="radio"
										value="counts"
									/>
									Acertos
								</label>
								<label>
									<input
										checked={phase === "scores"}
										name="veteran-phase"
										onChange={handlePhaseChange}
										type="radio"
										value="scores"
									/>
									Notas oficiais
								</label>
							</fieldset>
							<button
								className="button-secondary"
								disabled={isLoading}
								type="submit"
							>
								Atualizar lista
							</button>
						</form>
						{submissions.length === 0 ? (
							<p className="empty-state">
								Nenhum resultado sintético nesta etapa.
							</p>
						) : (
							<ul className="submission-list">
								{submissions.map((submission) => (
									<li key={submission.profile}>
										<h3>{submission.profile}</h3>
										{submission.counts === null ? (
											<p className="empty-state">
												Acertos por área não informados nesta etapa.
											</p>
										) : (
											<p>Acertos informados: {submission.counts.join(" · ")}</p>
										)}
										<p>
											{submission.scores
												? `Notas informadas: ${submission.scores.map((score) => (score / 100).toFixed(2)).join(" · ")}`
												: "Nenhuma nota oficial informada nesta etapa."}
										</p>
										<p>
											Posição demonstrativa: {submission.rank ?? "indisponível"}
										</p>
									</li>
								))}
							</ul>
						)}
						<section aria-labelledby="upload-title" className="upload-section">
							<h2 id="upload-title">Adicionar foto ao espaço UFPB</h2>
							<p>
								Envie somente uma imagem autorizada. A descrição acompanha a
								foto publicada; confirme que tem direito de compartilhá-la.
							</p>
							<form className="upload-form" onSubmit={handleUpload}>
								<label htmlFor="gallery-image">Imagem JPEG, PNG ou WebP</label>
								<input
									accept="image/jpeg,image/png,image/webp"
									id="gallery-image"
									onChange={handleImageChange}
									required
									type="file"
								/>
								<label htmlFor="gallery-alt">Descrição da imagem</label>
								<textarea
									id="gallery-alt"
									maxLength={180}
									minLength={5}
									onChange={(event) => setAlt(event.currentTarget.value)}
									required
									rows={3}
									value={alt}
								/>
								<label className="rights-check">
									<input
										checked={rightsConfirmed}
										onChange={handleRightsChange}
										required
										type="checkbox"
									/>
									Confirmo que tenho autorização para compartilhar esta imagem.
								</label>
								<button className="button-primary" type="submit">
									Enviar imagem para publicação
								</button>
								<p
									aria-live="polite"
									className={
										uploadError ? "form-message is-error" : "form-message"
									}
									role={uploadError ? "alert" : "status"}
								>
									{uploadMessage}
								</p>
							</form>
						</section>
					</section>
				) : null}
			</section>
			<footer className="site-footer">
				<p>Prévia local: nenhum dado real ou credencial de acesso é aceito.</p>
			</footer>
		</main>
	);
}

/**
 * validates the exact veteran list envelope and documented synthetic entries.
 * unexpected identifiers, malformed values, and excess records are not rendered.
 * @param value the decoded list response
 * @param phase the exact phase requested
 * @returns whether the response matches the documented bounded envelope
 */
function isSubmissionPayload(
	value: unknown,
	phase: Phase,
): value is { year: number; phase: Phase; submissions: Submission[] } {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}
	const payload = value as Record<string, unknown>;
	if (
		payload.year !== 2026 ||
		payload.phase !== phase ||
		!Array.isArray(payload.submissions) ||
		payload.submissions.length > 100
	) {
		return false;
	}

	return payload.submissions.every((entry) => isSubmission(entry, phase));
}

/**
 * validates one synthetic list row without accepting personal fields.
 * @param value a decoded submission entry
 * @param phase the list phase
 * @returns whether the row carries only safe documented values
 */
function isSubmission(value: unknown, phase: Phase): value is Submission {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}
	const entry = value as Record<string, unknown>;
	const validProfile = /^demo-applicant-0[1-3]$/.test(String(entry.profile));
	const validCounts =
		entry.counts === null
			? phase === "scores"
			: isIntegerTuple(entry.counts, 4, 45);
	const validScores = entry.scores === null || isOfficialScores(entry.scores);
	const validPhaseValues =
		phase === "counts" ? entry.scores === null : entry.scores !== null;
	const validRank =
		entry.rank === null ||
		(Number.isInteger(entry.rank) && Number(entry.rank) > 0);
	const scoreMaximum =
		phase === "scores" ? OFFICIAL_SCORE_SUM_MAX : COUNT_SCORE_SUM_MAX;
	const validScore =
		entry.score === null || isBoundedInteger(entry.score, scoreMaximum);
	return (
		validProfile &&
		validCounts &&
		validScores &&
		validPhaseValues &&
		validRank &&
		validScore
	);
}

/**
 * checks one unknown value against an inclusive integer ceiling.
 * @param value the decoded candidate
 * @param maximum the highest accepted integer
 * @returns whether the value is a non-negative integer within the ceiling
 */
function isBoundedInteger(value: unknown, maximum: number): value is number {
	return (
		typeof value === "number" &&
		Number.isInteger(value) &&
		value >= 0 &&
		value <= maximum
	);
}

/**
 * checks an exact-length array of bounded integer values.
 * @param value an unknown array candidate
 * @param expectedLength the required number of values
 * @param maximum the highest accepted value
 * @returns whether every entry is an integer in range
 */
function isIntegerTuple(
	value: unknown,
	expectedLength: number,
	maximum: number,
): value is number[] {
	return (
		Array.isArray(value) &&
		value.length === expectedLength &&
		value.every(
			(entry) => Number.isInteger(entry) && entry >= 0 && entry <= maximum,
		)
	);
}
