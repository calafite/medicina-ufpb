/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import type { ResultPhase } from "../lib/client/result-input.mts";
import { COUNT_FIELDS, GRADE_FIELDS } from "../lib/enem";
import NumberFields from "./number-fields";

/** holds the text of a result form before validation. */
export type ResultDraft = {
	/** selected ENEM year. */
	year: string;
	/** counts before the results, grades after them. */
	phase: ResultPhase;
	/** four hit counts and the expected essay grade. */
	counts: string[];
	/** five official grades. */
	scores: string[];
};

/**
 * builds an empty draft for the newest open year.
 * @param years open ENEM years, newest first.
 * @param phase initially selected phase.
 * @returns a blank draft.
 */
export function createDraft(
	years: readonly number[],
	phase: ResultPhase = "counts",
): ResultDraft {
	return {
		year: String(years[0] ?? ""),
		phase,
		counts: ["", "", "", "", ""],
		scores: ["", "", "", "", ""],
	};
}

/**
 * asks for either hit counts or official grades, never both.
 * @param props open years, current draft, and change handler.
 * @returns the shared result fields.
 */
export default function ResultFields({
	years,
	draft,
	onChange,
}: {
	years: readonly number[];
	draft: ResultDraft;
	onChange: (draft: ResultDraft) => void;
}) {
	const isCounts = draft.phase === "counts";
	return (
		<fieldset>
			<legend>Seu ENEM</legend>
			{years.length > 1 ? (
				<label>
					<span>Ano da prova</span>
					<select
						onChange={(event) =>
							onChange({ ...draft, year: event.currentTarget.value })
						}
						value={draft.year}
					>
						{years.map((year) => (
							<option key={year}>{year}</option>
						))}
					</select>
				</label>
			) : null}
			<div className="choice">
				<label>
					<input
						checked={isCounts}
						name="phase"
						onChange={() => onChange({ ...draft, phase: "counts" })}
						type="radio"
					/>
					<span>Só tenho os acertos</span>
				</label>
				<label>
					<input
						checked={!isCounts}
						name="phase"
						onChange={() => onChange({ ...draft, phase: "scores" })}
						type="radio"
					/>
					<span>Já saiu minha nota</span>
				</label>
			</div>
			{isCounts ? (
				<NumberFields
					fields={COUNT_FIELDS}
					onChange={(counts) => onChange({ ...draft, counts })}
					values={draft.counts}
				/>
			) : (
				<NumberFields
					fields={GRADE_FIELDS}
					onChange={(scores) => onChange({ ...draft, scores })}
					values={draft.scores}
				/>
			)}
			<p className="hint">
				{isCounts
					? "Na redação, ponha a nota que você espera. Pode ficar em branco, mas a estimativa fica bem mais larga. O ranking mostra só seu usuário e a média."
					: "Calculamos a média das cinco notas e guardamos apenas ela."}
			</p>
		</fieldset>
	);
}
