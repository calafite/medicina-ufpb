/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** estimates one ENEM average from hit counts with the trained INEP tables. */

import model from "./enem-average.json" with { type: "json" };

/** holds hits in Linguagens, Humanas, Natureza, and Matemática order. */
export type HitCounts = readonly [number, number, number, number];

/** carries one estimate and its likely range in hundredths of a point. */
export type AverageEstimate = {
	/** expected average of the five ENEM grades. */
	pointHundredths: number;
	/** tenth percentile of the errors seen near this estimate. */
	lowerHundredths: number;
	/** ninetieth percentile of the errors seen near this estimate. */
	upperHundredths: number;
	/** identifies the training data and coefficients. */
	version: string;
};

const AREA_COUNT = 4;
const MAX_HITS = 45;
const MAX_AVERAGE = 100_000;

/**
 * checks untrusted input for four whole hit counts within the exam length.
 * @param value decoded request or storage value.
 * @returns whether the value can be used by the model.
 */
export function isHitCounts(value: unknown): value is HitCounts {
	return (
		Array.isArray(value) &&
		value.length === AREA_COUNT &&
		value.every(
			(hits) => Number.isInteger(hits) && hits >= 0 && hits <= MAX_HITS,
		)
	);
}

/**
 * adds one table value per area to the intercept, then applies the error range
 * measured for that score band. essay grades are not an input, so their usual
 * spread is part of the range.
 * @param hits validated hit counts in area order.
 * @returns the bounded estimate, its range, and the model version.
 * @throws when a caller skips validation and passes unusable counts.
 */
export function estimateAverage(hits: HitCounts): AverageEstimate {
	if (!isHitCounts(hits)) throw new RangeError("invalid hit counts");
	const total = hits.reduce(
		(sum, count, area) => sum + (model.tablesHundredths[area]?.[count] ?? 0),
		model.interceptHundredths,
	);
	const point = clampAverage(total);
	const band = model.bandEdgesHundredths.filter((edge) => point >= edge).length;
	const [low = 0, high = 0] = model.residualsHundredths[band] ?? [];
	return {
		pointHundredths: point,
		lowerHundredths: clampAverage(point + low),
		upperHundredths: clampAverage(point + high),
		version: model.version,
	};
}

/**
 * keeps a value inside the possible range of an ENEM average.
 * @param value candidate average in hundredths.
 * @returns the nearest possible average.
 */
function clampAverage(value: number): number {
	return Math.min(MAX_AVERAGE, Math.max(0, value));
}
