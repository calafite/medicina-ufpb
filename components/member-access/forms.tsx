/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** presents labeled member forms without owning account or storage behavior. */

import { type ChangeEvent, type FormEvent, useId } from "react";
import type { ResultPhase } from "./form-model.mjs";

/** supplies state and callbacks to the registration form presentation. */
export type MemberRegistrationFormProps = {
	/** years accepted for the first ENEM result. */
	allowedYears: readonly number[];
	/** current email value and update callback. */
	email: string;
	onEmailChange: (value: string) => void;
	/** current username value and update callback. */
	username: string;
	onUsernameChange: (value: string) => void;
	/** current password value and update callback. */
	password: string;
	onPasswordChange: (value: string) => void;
	/** current private name value and update callback. */
	fullName: string;
	onFullNameChange: (value: string) => void;
	/** current private phone value and update callback. */
	phone: string;
	onPhoneChange: (value: string) => void;
	/** selected result year and update callback. */
	yearValue: string;
	onYearChange: (value: string) => void;
	/** selected first-result phase and update callback. */
	phase: ResultPhase;
	onPhaseChange: (value: ResultPhase) => void;
	/** current four count strings and indexed update callback. */
	countValues: readonly string[];
	onCountChange: (
		areaIndex: number,
		event: ChangeEvent<HTMLInputElement>,
	) => void;
	/** current five score strings and indexed update callback. */
	scoreValues: readonly string[];
	onScoreChange: (
		areaIndex: number,
		event: ChangeEvent<HTMLInputElement>,
	) => void;
	/** whether the injected registration adapter is available. */
	submissionEnabled: boolean;
	/** whether an adapter request is currently pending. */
	isSubmitting: boolean;
	/** safe validation or adapter failure message. */
	errorMessage: string;
	/** safe adapter success message. */
	successMessage: string;
	/** registration form submission handler. */
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const countAreas = [
	"Linguagens",
	"Ciências humanas",
	"Ciências da natureza",
	"Matemática",
];
const scoreAreas = [...countAreas, "Redação"];

/**
 * renders labeled registration fields and exactly one first-result editor.
 * @param props registration values, availability, status, and callbacks.
 * @returns a native form that leaves validation and submission to its owner.
 */
export function MemberRegistrationForm({
	allowedYears,
	email,
	onEmailChange,
	username,
	onUsernameChange,
	password,
	onPasswordChange,
	fullName,
	onFullNameChange,
	phone,
	onPhoneChange,
	yearValue,
	onYearChange,
	phase,
	onPhaseChange,
	countValues,
	onCountChange,
	scoreValues,
	onScoreChange,
	submissionEnabled,
	isSubmitting,
	errorMessage,
	successMessage,
	onSubmit,
}: MemberRegistrationFormProps) {
	const resultHintId = useId();

	return (
		<form className="submission-form entry-form" onSubmit={onSubmit}>
			<label className="score-field">
				<span>E-mail</span>
				<input
					autoComplete="email"
					required
					type="email"
					value={email}
					onChange={(event) => onEmailChange(event.currentTarget.value)}
				/>
			</label>
			<label className="score-field">
				<span>Nome de usuário</span>
				<input
					autoComplete="username"
					required
					spellCheck={false}
					type="text"
					value={username}
					onChange={(event) => onUsernameChange(event.currentTarget.value)}
				/>
			</label>
			<label className="score-field">
				<span>Senha</span>
				<input
					autoComplete="new-password"
					required
					type="password"
					value={password}
					onChange={(event) => onPasswordChange(event.currentTarget.value)}
				/>
			</label>
			<label className="score-field">
				<span>Nome completo</span>
				<input
					autoComplete="name"
					required
					type="text"
					value={fullName}
					onChange={(event) => onFullNameChange(event.currentTarget.value)}
				/>
			</label>
			<label className="score-field">
				<span>Telefone</span>
				<input
					autoComplete="tel"
					inputMode="tel"
					required
					type="tel"
					value={phone}
					onChange={(event) => onPhoneChange(event.currentTarget.value)}
				/>
			</label>
			<p className="field-note">
				Seu nome de usuário aparece na classificação. Seu nome completo e
				telefone são privados.
			</p>

			<label className="score-field entry-form">
				<span>Ano do ENEM</span>
				<select
					required
					value={yearValue}
					disabled={allowedYears.length === 0}
					onChange={(event) => onYearChange(event.currentTarget.value)}
				>
					<option value="">Selecione o ano</option>
					{allowedYears.map((allowedYear) => (
						<option key={allowedYear} value={allowedYear}>
							{allowedYear}
						</option>
					))}
				</select>
			</label>

			<fieldset className="phase-fieldset">
				<legend>Seu primeiro resultado</legend>
				<label>
					<input
						checked={phase === "counts"}
						name="first-result-phase"
						onChange={() => onPhaseChange("counts")}
						type="radio"
						value="counts"
					/>
					Acertos por área
				</label>
				<label>
					<input
						checked={phase === "scores"}
						name="first-result-phase"
						onChange={() => onPhaseChange("scores")}
						type="radio"
						value="scores"
					/>
					Notas oficiais
				</label>
			</fieldset>

			{phase === "counts" ? (
				<div className="score-fields">
					{countAreas.map((area, areaIndex) => (
						<label className="score-field" key={area}>
							<span>Acertos: {area}</span>
							<input
								aria-describedby={resultHintId}
								inputMode="numeric"
								max="45"
								min="0"
								required
								step="1"
								type="number"
								value={countValues[areaIndex]}
								onChange={(event) => onCountChange(areaIndex, event)}
							/>
						</label>
					))}
					<p className="field-note" id={resultHintId}>
						Informe uma quantidade inteira de 0 a 45 em cada área.
					</p>
				</div>
			) : (
				<div className="score-fields">
					{scoreAreas.map((area, areaIndex) => (
						<label className="score-field" key={area}>
							<span>Nota oficial: {area}</span>
							<input
								aria-describedby={resultHintId}
								inputMode="decimal"
								maxLength={7}
								pattern="[0-9]{1,4}([.,][0-9]{1,2})?"
								required
								spellCheck={false}
								type="text"
								value={scoreValues[areaIndex]}
								onChange={(event) => onScoreChange(areaIndex, event)}
							/>
						</label>
					))}
					<p className="field-note" id={resultHintId}>
						Informe notas de 0,00 a 1000,00. O valor será enviado em centésimos.
					</p>
				</div>
			)}

			{!submissionEnabled ? (
				<p className="field-note">
					O cadastro ainda não está conectado a um serviço de conta.
				</p>
			) : null}
			{errorMessage ? (
				<p aria-live="polite" className="form-message is-error" role="alert">
					{errorMessage}
				</p>
			) : null}
			{successMessage ? (
				<output aria-live="polite" className="form-message">
					{successMessage}
				</output>
			) : null}
			<button
				className="button-primary"
				disabled={!submissionEnabled || isSubmitting}
				type="submit"
			>
				{isSubmitting ? "Criando conta..." : "Criar conta"}
			</button>
		</form>
	);
}

/** supplies state and callbacks to the sign-in form presentation. */
export type MemberSignInFormProps = {
	/** current username-or-email value and update callback. */
	identifier: string;
	onIdentifierChange: (value: string) => void;
	/** current password value and update callback. */
	password: string;
	onPasswordChange: (value: string) => void;
	/** whether the injected sign-in adapter is available. */
	submissionEnabled: boolean;
	/** whether an adapter request is currently pending. */
	isSubmitting: boolean;
	/** safe validation or adapter failure message. */
	errorMessage: string;
	/** safe adapter success message. */
	successMessage: string;
	/** sign-in form submission handler. */
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

/**
 * renders one username-or-email control and one password control.
 * @param props sign-in values, availability, status, and callbacks.
 * @returns a native form that leaves authentication to its owner.
 */
export function MemberSignInForm({
	identifier,
	onIdentifierChange,
	password,
	onPasswordChange,
	submissionEnabled,
	isSubmitting,
	errorMessage,
	successMessage,
	onSubmit,
}: MemberSignInFormProps) {
	return (
		<form className="submission-form entry-form" onSubmit={onSubmit}>
			<label className="score-field">
				<span>Usuário ou e-mail</span>
				<input
					autoComplete="username"
					required
					spellCheck={false}
					type="text"
					value={identifier}
					onChange={(event) => onIdentifierChange(event.currentTarget.value)}
				/>
			</label>
			<label className="score-field">
				<span>Senha</span>
				<input
					autoComplete="current-password"
					required
					type="password"
					value={password}
					onChange={(event) => onPasswordChange(event.currentTarget.value)}
				/>
			</label>
			{!submissionEnabled ? (
				<p className="field-note">
					A entrada ainda não está conectada a um serviço de conta.
				</p>
			) : null}
			{errorMessage ? (
				<p aria-live="polite" className="form-message is-error" role="alert">
					{errorMessage}
				</p>
			) : null}
			{successMessage ? (
				<output aria-live="polite" className="form-message">
					{successMessage}
				</output>
			) : null}
			<button
				className="button-primary"
				disabled={!submissionEnabled || isSubmitting}
				type="submit"
			>
				{isSubmitting ? "Entrando..." : "Entrar"}
			</button>
		</form>
	);
}
