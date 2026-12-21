/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
/**
 * identifies the applicant's two separate result sources.
 * counts are objective inputs; scores are later self-reported official results.
 */
export type Phase = "counts" | "scores";

/**
 * represents one aggregate range in official-score hundredths.
 * the range describes source variation and is not a confidence interval.
 */
export type EstimateRange = {
	median: number;
	p10: number;
	p90: number;
};

/**
 * contains synthetic area calibrations and optional historical essay context.
 * essay context never describes the applicant's own essay or enters ranking.
 */
export type ApplicantEstimate = {
	calibrationVersion: string;
	source: "synthetic";
	areas: EstimateRange[];
	essayContext: EstimateRange | null;
};

/**
 * stores only the signed-in applicant's own phase standing and saved counts.
 */
export type ApplicantStanding = {
	year: number;
	phase: Phase;
	rank: number | null;
	cohortSize: number;
	score: number | null;
	demoSeatLine: number;
	boundary: "clear" | "inconclusive" | null;
	official: false;
	disclaimer?: string;
	counts: number[] | null;
	estimate: ApplicantEstimate | null;
};

/**
 * contains identity-free rows and full-cohort paging metadata.
 */
export type LeaderboardPage = {
	rows: { rank: number; score: number; isMine: boolean }[];
	sampleSize: number;
	page: number;
	pageSize: number;
};

/**
 * describes separate writes for counts and official scores.
 * score writes contain only the five supplied official values.
 */
export type ApplicantSubmission =
	| { year: number; phase: "counts"; counts: number[] }
	| { year: number; phase: "scores"; scores: number[] };

const OBJECTIVE_SCORE_HUNDREDTHS_MAX = 120000;
const ESSAY_SCORE_HUNDREDTHS_MAX = 100000;
const DISPLAY_SCORE_HUNDREDTHS_MAX = OBJECTIVE_SCORE_HUNDREDTHS_MAX;
const COUNT_MAX = 45;
const AREA_COUNT = 4;
const SCORE_COUNT = 5;
const LEADERBOARD_PAGE_SIZE = 10;
const LEADERBOARD_PAGE_MAX = 100;
const SAMPLE_MAX = 1000;

/**
 * validates input and creates a phase-specific API write payload.
 * official scores require only the five entered score fields.
 * @param phase the selected result source
 * @param countText four count field strings
 * @param scoreText five official score field strings
 * @returns the exact selected-phase payload or nothing when inputs are invalid
 */
export function buildApplicantSubmission(
	phase: Phase,
	countText: string[],
	scoreText: string[],
): ApplicantSubmission | undefined {
	if (phase === "counts") {
		const counts = parseIntegers(countText, AREA_COUNT, COUNT_MAX);
		return counts ? { year: 2026, phase, counts } : undefined;
	}

	const scores = parseScores(scoreText);
	return scores ? { year: 2026, phase, scores } : undefined;
}

/**
 * validates an own-standing response and treats omitted estimates as unavailable.
 * unavailable estimates retain counts while allowing a null rank and score.
 * @param value the decoded response candidate
 * @param phase the phase requested by the applicant
 * @returns a validated standing or nothing for malformed or mismatched data
 */
export function parseApplicantStanding(
	value: unknown,
	phase: Phase,
): ApplicantStanding | undefined {
	if (!isRecord(value)) {
		return undefined;
	}
	const rank = value.rank;
	const cohortSize = value.cohortSize;
	const score = value.score;
	const boundary = value.boundary;
	const estimateValue = value.estimate ?? null;
	const countsValue = value.counts;
	const disclaimer = value.disclaimer;
	const estimate = estimateValue === null ? null : parseEstimate(estimateValue);
	const counts = countsValue === null ? null : parseCounts(countsValue);
	const isEligible = rank !== null && score !== null && boundary !== null;
	const isUnavailableCounts =
		phase === "counts" &&
		rank === null &&
		score === null &&
		boundary === null &&
		estimate === null;

	if (
		value.year !== 2026 ||
		value.phase !== phase ||
		(!isPositiveInteger(rank) && !isUnavailableCounts) ||
		!isBoundedInteger(cohortSize, SAMPLE_MAX) ||
		(score !== null && !isBoundedHundredths(score)) ||
		!isPositiveInteger(value.demoSeatLine) ||
		(boundary !== null &&
			boundary !== "clear" &&
			boundary !== "inconclusive") ||
		value.official !== false ||
		(disclaimer !== undefined && typeof disclaimer !== "string") ||
		(countsValue !== null && counts === undefined) ||
		(phase === "counts" && counts === null) ||
		(estimateValue !== null && estimate === undefined) ||
		(phase === "scores" && estimate !== null) ||
		(isEligible && phase === "counts" && estimate === null) ||
		(isEligible &&
			(!isPositiveInteger(rank) || score === null || boundary === null)) ||
		(!isEligible && !isUnavailableCounts)
	) {
		return undefined;
	}
	const validatedEstimate = estimate ?? null;

	return {
		year: 2026,
		phase,
		rank: isPositiveInteger(rank) ? rank : null,
		cohortSize,
		score: score === null ? null : Number(score),
		demoSeatLine: value.demoSeatLine,
		boundary: boundary === null ? null : boundary,
		official: false,
		...(typeof disclaimer === "string" ? { disclaimer } : {}),
		counts: counts ?? null,
		estimate: validatedEstimate,
	};
}

/**
 * validates bounded leaderboard pages, including valid pages beyond the end.
 * every response row must contain only rank, aggregate score, and own marker.
 * @param value the decoded response candidate
 * @param requestedPage the requested page number
 * @returns a validated page or nothing for mismatched or unsafe data
 */
export function parseLeaderboardPage(
	value: unknown,
	requestedPage: number,
): LeaderboardPage | undefined {
	if (!isRecord(value)) {
		return undefined;
	}
	const { page, pageSize, sampleSize, rows } = value;
	if (
		!isPositiveInteger(requestedPage) ||
		requestedPage > LEADERBOARD_PAGE_MAX ||
		page !== requestedPage ||
		pageSize !== LEADERBOARD_PAGE_SIZE ||
		!isBoundedInteger(sampleSize, SAMPLE_MAX) ||
		!Array.isArray(rows)
	) {
		return undefined;
	}

	const expectedRows = Math.max(
		0,
		Math.min(
			LEADERBOARD_PAGE_SIZE,
			sampleSize - (requestedPage - 1) * LEADERBOARD_PAGE_SIZE,
		),
	);
	if (rows.length !== expectedRows) {
		return undefined;
	}
	const validatedRows: LeaderboardPage["rows"] = [];
	for (const row of rows) {
		if (!isLeaderboardRow(row, sampleSize)) {
			return undefined;
		}
		validatedRows.push(row);
	}
	if (validatedRows.filter((row) => row.isMine).length > 1) {
		return undefined;
	}

	return {
		rows: validatedRows,
		sampleSize,
		page: requestedPage,
		pageSize: LEADERBOARD_PAGE_SIZE,
	};
}

/**
 * formats an integer hundredths value for Brazilian Portuguese display.
 * @param value the non-negative score amount in hundredths
 * @returns a decimal score string with two fractional digits
 */
export function formatHundredths(value: number): string {
	return new Intl.NumberFormat("pt-BR", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value / 100);
}

/**
 * validates five official score hundredths against separate field ceilings.
 * objective fields use a generous synthetic ceiling; the essay ceiling is one thousand points.
 * @param value the decoded official score candidate
 * @returns a bounded five-score tuple or false for any invalid field
 */
export function isOfficialScores(
	value: unknown,
): value is [number, number, number, number, number] {
	if (!Array.isArray(value) || value.length !== SCORE_COUNT) {
		return false;
	}
	return value.every((score, index) => {
		const maximum =
			index === SCORE_COUNT - 1
				? ESSAY_SCORE_HUNDREDTHS_MAX
				: OBJECTIVE_SCORE_HUNDREDTHS_MAX;
		return isBoundedInteger(score, maximum);
	});
}

/**
 * parses an exact-length tuple of bounded whole numbers.
 * @param values the entered field strings
 * @param expectedLength the exact required field count
 * @param maximum the highest accepted integer
 * @returns the parsed values or nothing when any entry is invalid
 */
function parseIntegers(
	values: string[],
	expectedLength: number,
	maximum: number,
): number[] | undefined {
	if (
		values.length !== expectedLength ||
		values.some((value) => value.trim() === "")
	) {
		return undefined;
	}
	const parsedValues = values.map(Number);
	if (parsedValues.some((value) => !isBoundedInteger(value, maximum))) {
		return undefined;
	}
	return parsedValues;
}

/**
 * validates five decimal score fields and converts them to integer hundredths.
 * @param values the official score field strings
 * @returns five validated hundredths or nothing for invalid values
 */
function parseScores(values: string[]): number[] | undefined {
	if (
		values.length !== SCORE_COUNT ||
		values.some((value) => value.trim() === "")
	) {
		return undefined;
	}
	const scores = values.map((value) => Math.round(Number(value) * 100));
	if (
		!isOfficialScores(scores) ||
		scores.some(
			(score, index) => Math.abs(Number(values[index]) * 100 - score) > 0.00001,
		)
	) {
		return undefined;
	}
	return scores;
}

/**
 * parses the exact estimate fields and normalizes absent essay context to null.
 * @param value the decoded estimate candidate
 * @returns a validated estimate or nothing for malformed ranges
 */
function parseEstimate(value: unknown): ApplicantEstimate | undefined {
	if (!isRecord(value) || !Array.isArray(value.areas)) {
		return undefined;
	}
	const essayValue = value.essayContext ?? null;
	if (
		typeof value.calibrationVersion !== "string" ||
		value.calibrationVersion.trim().length === 0 ||
		value.calibrationVersion.length > 80 ||
		value.source !== "synthetic" ||
		value.areas.length !== AREA_COUNT ||
		!value.areas.every((area) =>
			isEstimateRange(area, OBJECTIVE_SCORE_HUNDREDTHS_MAX),
		) ||
		(essayValue !== null &&
			!isEstimateRange(essayValue, ESSAY_SCORE_HUNDREDTHS_MAX))
	) {
		return undefined;
	}
	return {
		calibrationVersion: value.calibrationVersion,
		source: "synthetic",
		areas: value.areas,
		essayContext: essayValue,
	};
}

/**
 * validates one aggregate range with ordered integer-hundredths quantiles.
 * each quantile must fit the ceiling for its source field.
 * @param value the decoded range candidate
 * @param maximum the highest accepted hundredths value for this field
 * @returns whether all three values are bounded and monotonic
 */
function isEstimateRange(
	value: unknown,
	maximum: number,
): value is EstimateRange {
	if (!isRecord(value)) {
		return false;
	}
	const { median, p10, p90 } = value;
	return (
		isBoundedInteger(p10, maximum) &&
		isBoundedInteger(median, maximum) &&
		isBoundedInteger(p90, maximum) &&
		p10 <= median &&
		median <= p90
	);
}

/**
 * validates saved counts without accepting strings or inferred values.
 * @param value the decoded counts or locally held saved tuple
 * @returns whether it contains exactly four counts from zero to forty-five
 */
function isCounts(value: unknown): value is number[] {
	return (
		Array.isArray(value) &&
		value.length === AREA_COUNT &&
		value.every((count) => isBoundedInteger(count, COUNT_MAX))
	);
}

/**
 * parses a saved count array from a standing response.
 * @param value the decoded count candidate
 * @returns validated persisted counts or nothing for malformed data
 */
function parseCounts(value: unknown): number[] | undefined {
	return isCounts(value) ? value : undefined;
}

/**
 * validates one anonymous row without accepting identifiers or extra fields.
 * @param value the decoded row candidate
 * @param sampleSize the complete eligible cohort size
 * @returns whether the row is bounded and identity-free
 */
function isLeaderboardRow(
	value: unknown,
	sampleSize: number,
): value is { rank: number; score: number; isMine: boolean } {
	if (!isRecord(value)) {
		return false;
	}
	const keys = Object.keys(value);
	return (
		keys.length === 3 &&
		keys.every(
			(key) => key === "rank" || key === "score" || key === "isMine",
		) &&
		isPositiveInteger(value.rank) &&
		value.rank <= sampleSize &&
		isBoundedHundredths(value.score) &&
		typeof value.isMine === "boolean"
	);
}

/**
 * checks one value against an inclusive non-negative integer ceiling.
 * @param value the unknown decoded value
 * @param maximum the highest accepted integer
 * @returns whether the value is an integer within the requested range
 */
function isBoundedInteger(value: unknown, maximum: number): value is number {
	return (
		Number.isInteger(value) && Number(value) >= 0 && Number(value) <= maximum
	);
}

/**
 * checks one score value against the supported displayed hundredths range.
 * @param value the unknown decoded value
 * @returns whether the value is an integer within the supported display ceiling
 */
function isBoundedHundredths(value: unknown): value is number {
	return isBoundedInteger(value, DISPLAY_SCORE_HUNDREDTHS_MAX);
}

/**
 * checks a positive integer without coercing strings or fractions.
 * @param value the unknown decoded value
 * @returns whether the value is a positive integer
 */
function isPositiveInteger(value: unknown): value is number {
	return Number.isInteger(value) && Number(value) > 0;
}

/**
 * checks whether decoded JSON is a non-null object record.
 * @param value the unknown decoded value
 * @returns whether the value can be read as a key-value record
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
