/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
"use client";

import { useState } from "react";

/**
 * identifies the two distinct phase-specific bulletin samples.
 */
type Phase = "counts" | "scores";

/**
 * represents one fictional row without implying a real applicant profile.
 */
type SampleRecord = {
	label: string;
	values: string[];
	total: string;
};

const SAMPLE_ROWS: Record<Phase, SampleRecord[]> = {
	counts: [
		{ label: "Amostra 01", values: ["40", "42", "39", "41"], total: "162" },
		{ label: "Amostra 02", values: ["40", "41", "40", "40"], total: "161" },
		{ label: "Amostra 03", values: ["39", "41", "40", "39"], total: "159" },
		{ label: "Amostra 04", values: ["38", "40", "40", "39"], total: "157" },
	],
	scores: [
		{
			label: "Amostra 01",
			values: ["982,00", "978,00", "965,00", "981,00", "974,00"],
			total: "4880,00",
		},
		{
			label: "Amostra 02",
			values: ["978,00", "961,00", "975,00", "972,00", "956,00"],
			total: "4842,00",
		},
		{
			label: "Amostra 03",
			values: ["960,00", "965,00", "971,00", "958,00", "962,00"],
			total: "4816,00",
		},
	],
};

/**
 * changes between separate synthetic counts and scores sample sheets.
 * phase selection replaces only the sheet body and retains the bulletin label.
 * @returns an accessible phase selector and clearly fictional sample table
 */
export default function BulletinSheet() {
	const [phase, setPhase] = useState<Phase>("counts");
	const rows = SAMPLE_ROWS[phase];
	const columns =
		phase === "counts"
			? ["Linguagens", "Humanas", "Natureza", "Matemática"]
			: ["Linguagens", "Humanas", "Natureza", "Matemática", "Redação"];

	/**
	 * selects the requested synthetic phase without combining cohort values.
	 * @param nextPhase the phase whose sample rows should be displayed
	 * @returns nothing
	 */
	function selectPhase(nextPhase: Phase) {
		setPhase(nextPhase);
	}

	return (
		<section aria-labelledby="sample-title" className="sample-sheet">
			<div className="sheet-heading">
				<div>
					<h2 id="sample-title">Exemplo de classificação</h2>
					<p className="sheet-subtitle">
						Prévia local com dados sintéticos. Recorte ilustrativo do ENEM 2026;
						não representa classificação oficial.
					</p>
				</div>
				<fieldset className="phase-switch">
					<legend>Escolha da etapa</legend>
					<button
						aria-pressed={phase === "counts"}
						onClick={() => selectPhase("counts")}
						type="button"
					>
						Acertos
					</button>
					<button
						aria-pressed={phase === "scores"}
						onClick={() => selectPhase("scores")}
						type="button"
					>
						Notas informadas
					</button>
				</fieldset>
			</div>
			<div aria-live="polite" className="table-wrap">
				<table>
					<caption>
						{phase === "counts"
							? "Amostra sintética de acertos por área"
							: "Amostra sintética de notas oficiais informadas"}
					</caption>
					<thead>
						<tr>
							<th scope="col">Perfil</th>
							{columns.map((column) => (
								<th key={column} scope="col">
									{column}
								</th>
							))}
							<th scope="col">Total</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row, rowIndex) => (
							<tr key={row.label}>
								<th scope="row">
									<span>{row.label}</span>
									<span className="row-rank">posição {rowIndex + 1}</span>
								</th>
								{row.values.map((value, valueIndex) => (
									<td key={`${row.label}-${columns[valueIndex]}`}>
										<span className="mobile-column">{columns[valueIndex]}</span>
										{value}
									</td>
								))}
								<td className="total-cell">
									<span className="mobile-column">Total</span>
									{row.total}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="sheet-footer">
				<p>
					Linha de referência demonstrativa após a posição 1. Empates que cruzem
					essa linha são inconclusivos.
				</p>
				<p>
					O simulador usa acertos para estimar faixas. Notas oficiais são
					informadas em uma etapa separada.
				</p>
			</div>
		</section>
	);
}
