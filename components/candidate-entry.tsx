/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * offers a synthetic applicant profile and requests a local demo session.
 * the browser sends only a documented synthetic identifier; server failures
 * remain visible and never expose response details or submitted values.
 * @returns an accessible local applicant entry form
 */
export default function CandidateEntry() {
	const router = useRouter();
	const [profile, setProfile] = useState("demo-applicant-01");
	const [message, setMessage] = useState("");
	const [isError, setIsError] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [hasSession, setHasSession] = useState(false);

	/**
	 * updates the selected synthetic profile without persisting it.
	 * @param event the profile selector change event
	 * @returns nothing
	 */
	function handleProfileChange(event: React.ChangeEvent<HTMLSelectElement>) {
		setProfile(event.currentTarget.value);
	}

	/**
	 * creates an applicant session through the documented local API route.
	 * a successful response enables navigation; any network or status failure
	 * produces a short recovery message and leaves the form available.
	 * @param event the form submission event
	 * @returns nothing
	 */
	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setIsSubmitting(true);
		setMessage("");
		setIsError(false);

		try {
			const response = await fetch("/api/demo/session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ kind: "applicant", profile }),
			});

			if (response.status !== 204) {
				throw new Error("session unavailable");
			}

			setHasSession(true);
			setMessage("Sessão de demonstração iniciada");
			router.push("/candidato");
		} catch {
			setHasSession(false);
			setIsError(true);
			setMessage("Não foi possível iniciar a sessão. Tente novamente.");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<section
			aria-labelledby="candidate-entry-title"
			className="entry-block"
			id="entrar"
		>
			<div className="entry-heading">
				<h2 id="candidate-entry-title">Entre para salvar seus resultados</h2>
				<p>Teste com um perfil de demonstração. Não use dados pessoais.</p>
			</div>
			<form className="entry-form" onSubmit={handleSubmit}>
				<label htmlFor="demo-profile">Perfil de demonstração</label>
				<select
					id="demo-profile"
					name="profile"
					onChange={handleProfileChange}
					value={profile}
				>
					<option value="demo-applicant-01">Perfil sintético 01</option>
					<option value="demo-applicant-02">Perfil sintético 02</option>
					<option value="demo-applicant-03">Perfil sintético 03</option>
				</select>
				<button
					className="button-primary"
					disabled={isSubmitting}
					type="submit"
				>
					{isSubmitting ? "Iniciando sessão…" : "Entrar no simulador"}
				</button>
				<p
					aria-live="polite"
					className={isError ? "entry-message is-error" : "entry-message"}
					role={isError ? "alert" : "status"}
				>
					{message}
				</p>
				{hasSession ? (
					<Link className="entry-next" href="/candidato">
						Abrir meus resultados
					</Link>
				) : null}
			</form>
		</section>
	);
}
