/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { keepDraft } from "../lib/client/draft";
import {
	AREAS,
	CUTOFF,
	describeGap,
	formatPoints,
	formatRange,
} from "../lib/enem";
import { estimateAverage, isHitCounts } from "../lib/model/enem-average.mts";
import NumberFields from "./number-fields";
import Spine from "./spine";

const LOWEST_LEVEL = 45_000;
const HIGHEST_LEVEL = 85_000;

/**
 * estimates the average while the visitor types and leads into registration.
 * nothing leaves the browser before the account form is sent.
 * @returns the fields, the estimate, and the spine that follows it.
 */
export default function Simulator() {
	const router = useRouter();
	const [values, setValues] = useState(["", "", "", ""]);
	const counts = values.map((value) =>
		/^\d{1,2}$/.test(value) ? Number(value) : Number.NaN,
	);
	const estimate = isHitCounts(counts) ? estimateAverage(counts) : null;
	const isOutOfRange = counts.some((count) => count > 45);

	/** keeps the counts and opens the account form. */
	function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
		event.preventDefault();
		if (!estimate) return;
		keepDraft(values);
		router.push("/cadastro");
	}

	return (
		<>
			<form className="simulator" onSubmit={handleSubmit}>
				<fieldset>
					<legend>Quantas questões você acertou?</legend>
					<NumberFields
						inputMode="numeric"
						labels={AREAS}
						onChange={setValues}
						unit="de 45"
						values={values}
					/>
				</fieldset>
				<output className="estimate">
					{estimate ? (
						<>
							<strong>{formatPoints(estimate.pointHundredths)}</strong>
							<span>
								média estimada, provavelmente entre{" "}
								{formatRange([
									estimate.lowerHundredths,
									estimate.upperHundredths,
								])}
								<br />
								{describeGap(estimate.pointHundredths)}
							</span>
						</>
					) : (
						<span>
							{isOutOfRange
								? "Cada área tem 45 questões. Confira os acertos."
								: `Preencha as quatro áreas para ver sua média. O último corte foi ${formatPoints(CUTOFF.hundredths)}.`}
						</span>
					)}
				</output>
				<button className="button" disabled={!estimate} type="submit">
					Salvar e entrar no ranking
				</button>
			</form>
			<Spine level={estimate ? toLevel(estimate.pointHundredths) : null} />
		</>
	);
}

/**
 * maps an average to a height on the spine.
 * @param hundredths estimated average.
 * @returns a position from zero to one.
 */
function toLevel(hundredths: number): number {
	const share = (hundredths - LOWEST_LEVEL) / (HIGHEST_LEVEL - LOWEST_LEVEL);
	return Math.min(1, Math.max(0, share));
}
