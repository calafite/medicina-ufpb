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
const GRADE_COUNT = 5;
const MAX_HITS = 45;
const MAX_GRADE = 100_000;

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
 * checks untrusted input for one possible grade.
 * @param value decoded request or storage value.
 * @returns whether the value is a grade in hundredths.
 */
export function isGrade(value: unknown): value is number {
	return (
		Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_GRADE
	);
}

/**
 * estimates the average from hits and, when known, the expected essay grade.
 * with an essay grade, only the four objective grades are estimated and the
 * range covers only their error. without one, a second set of tables also
 * covers the usual essay grade for the same hits, with a much wider range.
 * @param hits validated hit counts in area order.
 * @param essay expected essay grade in hundredths, or null when unknown.
 * @returns the bounded estimate, its range, and the model version.
 * @throws when a caller skips validation and passes unusable values.
 */
export function estimateAverage(
	hits: HitCounts,
	essay: number | null,
): AverageEstimate {
	if (!isHitCounts(hits)) throw new RangeError("invalid hit counts");
	if (essay !== null && !isGrade(essay)) throw new RangeError("invalid essay");
	const tables = essay === null ? model.withoutEssay : model.withEssay;
	const predicted = hits.reduce(
		(sum, count, area) => sum + (tables.tablesHundredths[area]?.[count] ?? 0),
		tables.interceptHundredths,
	);
	const { bandEdgesHundredths, residualsHundredths } = tables;
	const band = bandEdgesHundredths.filter((edge) => predicted >= edge).length;
	const [low = 0, high = 0] = residualsHundredths[band] ?? [];
	const point = predicted + Math.round((essay ?? 0) / GRADE_COUNT);
	return {
		pointHundredths: clampAverage(point),
		lowerHundredths: clampAverage(point + Math.min(0, low)),
		upperHundredths: clampAverage(point + Math.max(0, high)),
		version: model.version,
	};
}

/**
 * keeps a value inside the possible range of an ENEM average.
 * @param value candidate average in hundredths.
 * @returns the nearest possible average.
 */
function clampAverage(value: number): number {
	return Math.min(MAX_GRADE, Math.max(0, value));
}
