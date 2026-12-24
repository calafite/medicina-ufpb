/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readDraft } from "../lib/client/draft";
import { buildInitialResult } from "../lib/client/result-input.mts";
import { send } from "../lib/client/send";
import ResultFields, { createDraft } from "./result-fields";

/**
 * creates an applicant with a first result, or a veteran with the class code.
 * @param props open years for applicants; an empty list means a veteran.
 * @returns the registration form.
 */
export default function RegisterForm({ years }: { years: readonly number[] }) {
	const router = useRouter();
	const isVeteran = years.length === 0;
	const [draft, setDraft] = useState(() => createDraft(years));
	const [message, setMessage] = useState<string | null>(null);
	const [isSending, setIsSending] = useState(false);

	useEffect(() => {
		const counts = readDraft();
		if (counts) setDraft((current) => ({ ...current, counts }));
	}, []);

	/** validates the result, registers, and opens the member area. */
	async function handleSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		const fields = Object.fromEntries(new FormData(event.currentTarget));
		const { phase: _phase, ...profile } = fields;
		const result = isVeteran
			? undefined
			: buildInitialResult(
					draft.year,
					years,
					draft.phase,
					draft.counts,
					draft.scores,
				);
		if (!isVeteran && !result) {
			setMessage(describeInvalid(draft.phase));
			return;
		}
		setIsSending(true);
		const failure = await send("/api/register", "POST", {
			...profile,
			...(result ? { result } : {}),
		});
		setIsSending(false);
		setMessage(failure);
		if (!failure) router.push(isVeteran ? "/veteranos" : "/painel");
	}

	return (
		<form className="form" onSubmit={handleSubmit}>
			{isVeteran ? null : (
				<ResultFields draft={draft} onChange={setDraft} years={years} />
			)}
			<fieldset>
				<legend>Sua conta</legend>
				<label>
					<span>Usuário</span>
					<input
						autoCapitalize="none"
						autoComplete="username"
						maxLength={30}
						minLength={3}
						name="username"
						pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}"
						required
						spellCheck={false}
						title="De 3 a 30 letras sem acento, números, ponto, hífen ou sublinhado"
					/>
					<small>É o único nome que aparece no ranking.</small>
				</label>
				<label>
					<span>E-mail</span>
					<input autoComplete="email" name="email" required type="email" />
				</label>
				<label>
					<span>Senha</span>
					<input
						autoComplete="new-password"
						maxLength={256}
						minLength={8}
						name="password"
						required
						type="password"
					/>
					<small>Pelo menos 8 caracteres.</small>
				</label>
				<label>
					<span>Nome completo</span>
					<input autoComplete="name" maxLength={120} name="fullName" required />
				</label>
				<label>
					<span>Telefone com DDD</span>
					<input
						autoComplete="tel"
						maxLength={32}
						name="phone"
						required
						type="tel"
					/>
				</label>
				{isVeteran ? (
					<label>
						<span>Código da turma</span>
						<input autoComplete="off" name="code" required type="password" />
						<small>Peça a quem já administra o projeto.</small>
					</label>
				) : (
					<p className="hint">
						Nome, e-mail e telefone ficam visíveis só para os veteranos do
						projeto. Você pode apagar a conta quando quiser.
					</p>
				)}
			</fieldset>
			{message ? (
				<p className="form-error" role="alert">
					{message}
				</p>
			) : null}
			<button className="button" disabled={isSending} type="submit">
				{isSending ? "Criando conta…" : "Criar conta"}
			</button>
		</form>
	);
}

/**
 * names the rule that an invalid result broke.
 * @param phase selected result phase.
 * @returns a message for the visitor.
 */
export function describeInvalid(phase: "counts" | "scores"): string {
	return phase === "counts"
		? "Informe os acertos das quatro áreas, de 0 a 45. A redação esperada, se houver, vai de 0 a 1000."
		: "Informe as cinco notas, de 0 a 1000, com até duas casas decimais.";
}
