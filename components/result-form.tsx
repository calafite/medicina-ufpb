/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	buildInitialResult,
	type ResultPhase,
} from "../lib/client/result-input.mts";
import { send } from "../lib/client/send";
import { describeInvalid } from "./register-form";
import ResultFields, { createDraft } from "./result-fields";

/**
 * replaces the member's counts or adds the official grades.
 * @param props open years and the phase currently on screen.
 * @returns the update form.
 */
export default function ResultForm({
	years,
	phase,
}: {
	years: readonly number[];
	phase: ResultPhase;
}) {
	const router = useRouter();
	const [draft, setDraft] = useState(() => createDraft(years, phase));
	const [message, setMessage] = useState<string | null>(null);
	const [isSending, setIsSending] = useState(false);

	/** saves a valid result and shows its ranking. */
	async function handleSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		const { year, counts, scores } = draft;
		const result = buildInitialResult(year, years, draft.phase, counts, scores);
		if (!result) {
			setMessage(describeInvalid(draft.phase));
			return;
		}
		setIsSending(true);
		const failure = await send("/api/results", "PUT", result);
		setIsSending(false);
		setMessage(failure);
		if (failure) return;
		router.push(draft.phase === "scores" ? "/painel?nota=oficial" : "/painel");
		router.refresh();
	}

	return (
		<form className="form" onSubmit={handleSubmit}>
			<ResultFields draft={draft} onChange={setDraft} years={years} />
			{message ? (
				<p className="form-error" role="alert">
					{message}
				</p>
			) : null}
			<button className="button" disabled={isSending} type="submit">
				{isSending ? "Salvando…" : "Salvar resultado"}
			</button>
		</form>
	);
}
