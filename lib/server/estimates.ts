/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
/**
 * supplies deterministic synthetic quantiles for the local applicant preview.
 * objective areas use separate count bins; essay context uses total-hit bins.
 */
export type Quantiles = {
	median: number;
	p10: number;
	p90: number;
};

/**
 * describes an estimate response that is never used as official data.
 * area order is linguagens, humanas, natureza, then matemática.
 */
export type SyntheticEstimate = {
	calibrationVersion: string;
	source: "synthetic";
	areas: [Quantiles, Quantiles, Quantiles, Quantiles];
	essayContext: Quantiles | null;
};

/**
 * defines one inclusive count interval and its synthetic score quantiles.
 * values use integer hundredths and are not an empirical or official source.
 */
type CalibrationBand = Quantiles & {
	lowerCount: number;
	upperCount: number;
};

const CALIBRATION_VERSION = "demo-synthetic-v2";

const AREA_BANDS: readonly (readonly CalibrationBand[])[] = [
	[
		{ lowerCount: 0, upperCount: 9, median: 48000, p10: 42000, p90: 53000 },
		{ lowerCount: 10, upperCount: 19, median: 55000, p10: 49000, p90: 61000 },
		{ lowerCount: 25, upperCount: 29, median: 62000, p10: 57000, p90: 67000 },
		{ lowerCount: 30, upperCount: 39, median: 65000, p10: 60000, p90: 71000 },
		{ lowerCount: 40, upperCount: 45, median: 71000, p10: 66000, p90: 76000 },
	],
	[
		{ lowerCount: 0, upperCount: 9, median: 50000, p10: 44000, p90: 56000 },
		{ lowerCount: 10, upperCount: 19, median: 59000, p10: 53000, p90: 65000 },
		{ lowerCount: 20, upperCount: 24, median: 63000, p10: 58000, p90: 68000 },
		{ lowerCount: 25, upperCount: 29, median: 65000, p10: 60000, p90: 71000 },
		{ lowerCount: 30, upperCount: 39, median: 68000, p10: 63000, p90: 73000 },
		{ lowerCount: 40, upperCount: 45, median: 74000, p10: 69000, p90: 79000 },
	],
	[
		{ lowerCount: 0, upperCount: 9, median: 52000, p10: 45000, p90: 58000 },
		{ lowerCount: 10, upperCount: 19, median: 61000, p10: 55000, p90: 67000 },
		{ lowerCount: 20, upperCount: 24, median: 66000, p10: 60000, p90: 72000 },
		{ lowerCount: 25, upperCount: 29, median: 69000, p10: 63000, p90: 75000 },
		{ lowerCount: 30, upperCount: 39, median: 72000, p10: 66000, p90: 78000 },
		{ lowerCount: 40, upperCount: 45, median: 78000, p10: 72000, p90: 84000 },
	],
	[
		{ lowerCount: 0, upperCount: 9, median: 54000, p10: 47000, p90: 61000 },
		{ lowerCount: 10, upperCount: 19, median: 63000, p10: 57000, p90: 70000 },
		{ lowerCount: 20, upperCount: 24, median: 69000, p10: 63000, p90: 75000 },
		{ lowerCount: 25, upperCount: 29, median: 72000, p10: 66000, p90: 79000 },
		{ lowerCount: 30, upperCount: 39, median: 76000, p10: 69000, p90: 82000 },
		{ lowerCount: 40, upperCount: 45, median: 82000, p10: 75000, p90: 89000 },
	],
];

const ESSAY_BANDS: readonly CalibrationBand[] = [
	{ lowerCount: 0, upperCount: 49, median: 45000, p10: 40000, p90: 50000 },
	{ lowerCount: 50, upperCount: 99, median: 56000, p10: 50000, p90: 62000 },
	{ lowerCount: 100, upperCount: 149, median: 67000, p10: 61000, p90: 74000 },
	{ lowerCount: 150, upperCount: 179, median: 76000, p10: 69000, p90: 82000 },
];

/**
 * estimates objective-area quantiles and separate historical essay context.
 * unsupported values return null; essay context never supplies an area score.
 */
export function estimateCounts(
	counts: readonly number[],
): SyntheticEstimate | null {
	if (
		counts.length !== AREA_BANDS.length ||
		!counts.every(
			(count) => Number.isInteger(count) && count >= 0 && count <= 45,
		)
	)
		return null;
	const areas = counts.map((count, index) =>
		findBand(AREA_BANDS[index], count),
	);
	if (areas.some((area) => area === undefined)) return null;
	const essayContext = findBand(
		ESSAY_BANDS,
		counts.reduce((total, count) => total + count, 0),
	);
	return {
		calibrationVersion: CALIBRATION_VERSION,
		source: "synthetic",
		areas: areas as [Quantiles, Quantiles, Quantiles, Quantiles],
		essayContext: essayContext ?? null,
	};
}

/**
 * resolves a single inclusive synthetic count bucket.
 * an absent bucket remains unavailable rather than extrapolating a value.
 */
function findBand(
	bands: readonly CalibrationBand[],
	count: number,
): Quantiles | undefined {
	const band = bands.find(
		(candidate) =>
			count >= candidate.lowerCount && count <= candidate.upperCount,
	);
	if (!band) return undefined;
	return { median: band.median, p10: band.p10, p90: band.p90 };
}
