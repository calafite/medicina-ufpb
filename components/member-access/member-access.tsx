/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

/** coordinates member registration and sign-in without owning an auth backend. */

import { useId, useState } from "react";
import {
	buildInitialResult,
	type InitialResult,
	type ResultPhase,
} from "./form-model.mjs";
import { MemberRegistrationForm, MemberSignInForm } from "./forms";

/** names the two account access modes. */
type AccessMode = "register" | "sign-in";

/** carries the account fields and one first ENEM result to registration. */
export type MemberRegistrationInput = {
	/** email address used to create the account. */
	email: string;
	/** public username shown in member standings. */
	username: string;
	/** password submitted only to the injected account service. */
	password: string;
	/** private real name supplied during registration. */
	fullName: string;
	/** private contact phone supplied during registration. */
	phone: string;
	/** one count-based or score-based first ENEM result. */
	result: InitialResult;
};

/** carries one identifier and its password to the sign-in adapter. */
export type MemberSignInInput = {
	/** one username or email value. */
	identifier: string;
	/** password submitted only to the injected account service. */
	password: string;
};

/** defines the optional account adapters and available ENEM years. */
export type MemberAccessProps = {
	/** years accepted for the first ENEM result, supplied by the parent. */
	allowedYears: readonly number[];
	/** enables this interface's submit controls; server authorization is separate. */
	enabled?: boolean;
	/** async registration adapter, absent when registration is unconnected. */
	register?: (input: MemberRegistrationInput) => Promise<void>;
	/** async sign-in adapter, absent when sign-in is unconnected. */
	signIn?: (input: MemberSignInInput) => Promise<void>;
};

/**
 * coordinates the two form modes and their injected adapter calls.
 * @param props available years, optional submission switch, and auth adapters.
 * @returns accessible account forms that retain values while the mode changes.
 * @remarks only selected values are submitted; the service must authorize every real operation.
 */
export function MemberAccess({
	allowedYears,
	enabled = false,
	register,
	signIn,
}: MemberAccessProps) {
	const headingId = useId();
	const [mode, setMode] = useState<AccessMode>("register");
	const [email, setEmail] = useState("");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [identifier, setIdentifier] = useState("");
	const [yearValue, setYearValue] = useState(
		allowedYears[0] ? String(allowedYears[0]) : "",
	);
	const [phase, setPhase] = useState<ResultPhase>("counts");
	const [countValues, setCountValues] = useState(["", "", "", ""]);
	const [scoreValues, setScoreValues] = useState(["", "", "", "", ""]);
	const [errorMessage, setErrorMessage] = useState("");
	const [successMessage, setSuccessMessage] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const registrationEnabled = enabled && register !== undefined;
	const signInEnabled = enabled && signIn !== undefined;

	/**
	 * changes the visible form without discarding entered account details.
	 * @param nextMode form mode selected by the member.
	 * @returns nothing; clears only transient status messages.
	 */
	function handleModeChange(nextMode: AccessMode): void {
		if (nextMode === "sign-in" && identifier.trim() === "") {
			setIdentifier(username.trim() || email.trim());
		}
		setMode(nextMode);
		setErrorMessage("");
		setSuccessMessage("");
	}

	/**
	 * updates one objective-area count while preserving the other inputs.
	 * @param areaIndex position of the edited count.
	 * @param event native count input change.
	 * @returns nothing; clears a stale validation message.
	 */
	function handleCountChange(
		areaIndex: number,
		event: React.ChangeEvent<HTMLInputElement>,
	): void {
		const nextValue = event.currentTarget.value;
		setCountValues((currentValues) =>
			currentValues.map((currentValue, currentIndex) =>
				currentIndex === areaIndex ? nextValue : currentValue,
			),
		);
		setErrorMessage("");
	}

	/**
	 * updates one official score while preserving the other inputs.
	 * @param areaIndex position of the edited score.
	 * @param event native score input change.
	 * @returns nothing; clears a stale validation message.
	 */
	function handleScoreChange(
		areaIndex: number,
		event: React.ChangeEvent<HTMLInputElement>,
	): void {
		const nextValue = event.currentTarget.value;
		setScoreValues((currentValues) =>
			currentValues.map((currentValue, currentIndex) =>
				currentIndex === areaIndex ? nextValue : currentValue,
			),
		);
		setErrorMessage("");
	}

	/**
	 * validates and sends one phase-specific registration payload.
	 * the form model excludes all counts from official-score submissions.
	 * @param event native registration form submission.
	 * @returns nothing; reports safe validation, adapter failure, or success copy.
	 * @remarks adapter errors are not logged or exposed because they may contain private data.
	 */
	async function handleRegistrationSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		setErrorMessage("");
		setSuccessMessage("");

		if (!registrationEnabled || register === undefined) {
			setErrorMessage("O cadastro ainda não está conectado.");
			return;
		}

		const result = buildInitialResult(
			yearValue,
			allowedYears,
			phase,
			countValues,
			scoreValues,
		);
		if (result === undefined) {
			setErrorMessage(
				phase === "counts"
					? "Confira o ano e informe quatro quantidades inteiras entre 0 e 45."
					: "Confira o ano e informe cinco notas entre 0,00 e 1000,00, com até duas casas decimais.",
			);
			return;
		}

		setIsSubmitting(true);
		try {
			await register({
				email: email.trim(),
				username: username.trim(),
				password,
				fullName: fullName.trim(),
				phone: phone.trim(),
				result,
			});
			setIdentifier(username.trim() || email.trim());
			setPassword("");
			setMode("sign-in");
			setSuccessMessage("Conta criada. Entre com seu usuário ou e-mail.");
		} catch {
			setErrorMessage(
				"Não foi possível criar a conta. Confira os dados e tente novamente.",
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	/**
	 * submits one normalized username-or-email identifier and its password.
	 * @param event native sign-in form submission.
	 * @returns nothing; reports a safe generic failure or success message.
	 * @remarks adapter errors are not logged or exposed because they may contain private data.
	 */
	async function handleSignInSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		setErrorMessage("");
		setSuccessMessage("");

		if (!signInEnabled || signIn === undefined) {
			setErrorMessage("A entrada ainda não está conectada.");
			return;
		}

		setIsSubmitting(true);
		try {
			await signIn({ identifier: identifier.trim(), password });
			setPassword("");
			setSuccessMessage("Entrada realizada.");
		} catch {
			setErrorMessage(
				"Não foi possível entrar. Confira o usuário, o e-mail e a senha.",
			);
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<section aria-labelledby={headingId} className="workspace">
			<h1 id={headingId}>Entre ou crie sua conta</h1>
			<p className="page-intro">
				Acompanhe sua posição e mantenha seu primeiro resultado do ENEM em um só
				lugar.
			</p>
			<fieldset className="phase-switch">
				<legend>Escolha uma opção</legend>
				<button
					aria-pressed={mode === "sign-in"}
					className={mode === "sign-in" ? "button-primary" : "button-secondary"}
					disabled={isSubmitting}
					onClick={() => handleModeChange("sign-in")}
					type="button"
				>
					Entrar
				</button>
				<button
					aria-pressed={mode === "register"}
					className={
						mode === "register" ? "button-primary" : "button-secondary"
					}
					disabled={isSubmitting}
					onClick={() => handleModeChange("register")}
					type="button"
				>
					Criar conta
				</button>
			</fieldset>

			{mode === "register" ? (
				<MemberRegistrationForm
					allowedYears={allowedYears}
					countValues={countValues}
					email={email}
					errorMessage={errorMessage}
					fullName={fullName}
					isSubmitting={isSubmitting}
					onCountChange={handleCountChange}
					onEmailChange={setEmail}
					onFullNameChange={setFullName}
					onPasswordChange={setPassword}
					onPhoneChange={setPhone}
					onPhaseChange={setPhase}
					onScoreChange={handleScoreChange}
					onSubmit={handleRegistrationSubmit}
					onUsernameChange={setUsername}
					onYearChange={setYearValue}
					password={password}
					phase={phase}
					phone={phone}
					scoreValues={scoreValues}
					successMessage={successMessage}
					submissionEnabled={registrationEnabled}
					username={username}
					yearValue={yearValue}
				/>
			) : (
				<MemberSignInForm
					errorMessage={errorMessage}
					identifier={identifier}
					isSubmitting={isSubmitting}
					onIdentifierChange={setIdentifier}
					onPasswordChange={setPassword}
					onSubmit={handleSignInSubmit}
					password={password}
					successMessage={successMessage}
					submissionEnabled={signInEnabled}
				/>
			)}
		</section>
	);
}
