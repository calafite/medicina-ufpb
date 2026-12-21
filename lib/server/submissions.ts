/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import type { Document } from "mongodb";
import type { DemoConfig } from "./config";
import { estimateCounts, type SyntheticEstimate } from "./estimates";

const LEADERBOARD_PAGE_SIZE = 10;
const LEADERBOARD_MAX_PAGES = 100;
const OBJECTIVE_SCORE_HUNDREDTHS_MAX = 120000;
const ESSAY_SCORE_HUNDREDTHS_MAX = 100000;
export const MAX_ELIGIBLE_RECORDS = 1000;

/** stores only synthetic enrollment data allowed by the demo contract. */
export type Submission = Document & {
	applicantId: string;
	year: number;
	phase: "counts" | "scores";
	counts: [number, number, number, number] | null;
	scores?: [number, number, number, number, number];
	createdAt: Date;
	updatedAt: Date;
};

/** summarizes one applicant's phase-specific data without cohort identities. */
export type Standing = {
	year: number;
	phase: "counts" | "scores";
	counts: Submission["counts"];
	scores?: NonNullable<Submission["scores"]>;
	rank: number | null;
	cohortSize: number;
	score: number | null;
	demoSeatLine: number;
	boundary: "clear" | "inconclusive" | null;
	official: false;
	disclaimer: "fictional comparison only; not an admission result or prediction";
	estimate: SyntheticEstimate | null;
};

/** describes the caller-safe, paginated member leaderboard response. */
export type Leaderboard = {
	rows: { rank: number; score: number; isMine: boolean }[];
	sampleSize: number;
	page: number;
	pageSize: number;
};

/**
 * validates exact phase-specific fields and numeric limits before storage.
 * counts require four values; scores require five and may omit counts.
 * invalid shapes return undefined without writing partial data.
 */
export function parseSubmission(
	input: unknown,
	config: DemoConfig,
): Omit<Submission, "applicantId" | "createdAt" | "updatedAt"> | undefined {
	if (
		!isRecord(input) ||
		!hasOnly(input, ["year", "phase", "counts", "scores"])
	)
		return undefined;
	if (!isSupportedYear(input.year, config) || !isPhase(input.phase))
		return undefined;
	const counts =
		input.counts === undefined ? undefined : parseTuple(input.counts, 4, 45);
	const scores =
		input.scores === undefined ? undefined : parseOfficialScores(input.scores);
	if (input.phase === "counts" && (!counts || input.scores !== undefined))
		return undefined;
	if (
		input.phase === "scores" &&
		(!scores || (input.counts !== undefined && !counts))
	)
		return undefined;
	return {
		year: input.year,
		phase: input.phase,
		counts: (counts ?? null) as Submission["counts"],
		...(scores ? { scores: scores as NonNullable<Submission["scores"]> } : {}),
	};
}

/**
 * parses five official score hundredths against their separate field ceilings.
 * objective values use a synthetic input ceiling; essay stays capped at one thousand points.
 * @param value the decoded score tuple candidate
 * @returns the validated five-score tuple or nothing when any field is invalid
 */
function parseOfficialScores(
	value: unknown,
): [number, number, number, number, number] | undefined {
	if (!Array.isArray(value) || value.length !== 5) return undefined;
	const isValid = value.every((score, index) => {
		const maximum =
			index === 4 ? ESSAY_SCORE_HUNDREDTHS_MAX : OBJECTIVE_SCORE_HUNDREDTHS_MAX;
		return (
			typeof score === "number" &&
			Number.isInteger(score) &&
			score >= 0 &&
			score <= maximum
		);
	});
	return isValid
		? (value as [number, number, number, number, number])
		: undefined;
}

/**
 * validates year and phase query parameters against configured scope.
 * returns no partial query so callers cannot accidentally run an unscoped list.
 */
export function parseScope(
	yearText: string | null,
	phaseText: string | null,
	config: DemoConfig,
): { year: number; phase: "counts" | "scores" } | undefined {
	if (
		!yearText ||
		!/^(20\d{2})$/.test(yearText) ||
		!phaseText ||
		!isPhase(phaseText)
	)
		return undefined;
	const year = Number(yearText);
	return config.years.includes(year) ? { year, phase: phaseText } : undefined;
}

/**
 * parses an optional leaderboard page inside the fixed safety ceiling.
 * an omitted value selects page one; malformed or excessive values are refused.
 */
export function parseLeaderboardPage(
	pageText: string | null,
): number | undefined {
	if (pageText === null) return 1;
	if (!/^[1-9]\d*$/.test(pageText)) return undefined;
	const page = Number(pageText);
	return Number.isSafeInteger(page) && page <= LEADERBOARD_MAX_PAGES
		? page
		: undefined;
}

/**
 * computes competition rank and fictional boundary status from exact measures.
 * ties share rank; a tie spanning the configured seat line is inconclusive.
 */
export function calculateStanding(
	records: Submission[],
	applicantId: string,
	seatCount: number,
): Standing | undefined {
	const applicant = records.find(
		(record) => record.applicantId === applicantId,
	);
	if (!applicant) return undefined;
	const applicantEstimate =
		applicant.phase === "counts" && applicant.counts
			? estimateCounts(applicant.counts)
			: null;
	const applicantMeasure = measure(applicant, applicantEstimate);
	const eligibleMeasures = records
		.filter((record) => record.phase === applicant.phase)
		.map((record) =>
			measure(
				record,
				record.phase === "counts" && record.counts
					? estimateCounts(record.counts)
					: null,
			),
		)
		.filter((score): score is number => score !== undefined)
		.sort((left, right) => right - left);
	const rank =
		applicantMeasure === undefined
			? null
			: eligibleMeasures.filter((score) => score > applicantMeasure).length + 1;
	const tieEnd =
		applicantMeasure === undefined
			? 0
			: eligibleMeasures.filter((score) => score >= applicantMeasure).length;
	return {
		year: applicant.year,
		phase: applicant.phase,
		counts: applicant.counts ?? null,
		...(applicant.phase === "scores" && hasValidScores(applicant)
			? { scores: applicant.scores }
			: {}),
		rank,
		cohortSize: eligibleMeasures.length,
		score:
			applicantMeasure === undefined
				? null
				: displayedAverage(applicantMeasure, applicant.phase),
		demoSeatLine: seatCount,
		boundary:
			applicantMeasure === undefined || rank === null
				? null
				: rank <= seatCount && tieEnd > seatCount
					? "inconclusive"
					: "clear",
		official: false,
		disclaimer:
			"fictional comparison only; not an admission result or prediction",
		estimate: applicantEstimate,
	};
}

/**
 * computes all eligible rows before slicing one leaderboard page.
 * stable internal identity order never changes competition rank or leaves the api.
 */
export function calculateLeaderboard(
	records: Submission[],
	applicantId: string,
	page: number,
): Leaderboard | undefined {
	if (records.length > MAX_ELIGIBLE_RECORDS) return undefined;
	const eligible = records
		.map((record) => ({ record, scoreSum: measure(record) }))
		.filter(
			(entry): entry is { record: Submission; scoreSum: number } =>
				entry.scoreSum !== undefined,
		)
		.sort((left, right) => {
			if (right.scoreSum !== left.scoreSum)
				return right.scoreSum - left.scoreSum;
			return left.record.applicantId.localeCompare(right.record.applicantId);
		});
	let previousScore: number | undefined;
	let competitionRank = 0;
	const ranked = eligible.map((entry, index) => {
		if (entry.scoreSum !== previousScore) competitionRank = index + 1;
		previousScore = entry.scoreSum;
		return {
			rank: competitionRank,
			score: displayedAverage(entry.scoreSum, entry.record.phase),
			isMine: entry.record.applicantId === applicantId,
		};
	});
	const offset = (page - 1) * LEADERBOARD_PAGE_SIZE;
	return {
		rows: ranked.slice(offset, offset + LEADERBOARD_PAGE_SIZE),
		sampleSize: eligible.length,
		page,
		pageSize: LEADERBOARD_PAGE_SIZE,
	};
}

/**
 * checks whether all five official score values are present and valid.
 * incomplete records are excluded from the scores-stage cohort.
 */
export function hasValidScores(
	record: Submission,
): record is Submission & { scores: NonNullable<Submission["scores"]> } {
	return parseOfficialScores(record.scores) !== undefined;
}

/**
 * returns the measure for a record's own phase without cross-phase fallback.
 * a scores-phase record without five values has no eligible comparison measure.
 */
function measure(
	record: Submission,
	suppliedEstimate?: SyntheticEstimate | null,
): number | undefined {
	if (record.phase === "counts") {
		if (!record.counts) return undefined;
		const estimate =
			suppliedEstimate === undefined
				? estimateCounts(record.counts)
				: suppliedEstimate;
		return estimate?.areas.reduce((total, area) => total + area.median, 0);
	}
	return hasValidScores(record)
		? record.scores.reduce((total, score) => total + score, 0)
		: undefined;
}

/**
 * rounds a phase score average to an integer hundredths display value.
 * exact sums remain the basis for all ranks and ties.
 */
function displayedAverage(
	scoreSum: number,
	phase: Submission["phase"],
): number {
	return Math.round(scoreSum / (phase === "counts" ? 4 : 5));
}

/**
 * checks whether a decoded object is a plain key-value record.
 * arrays and null are rejected to keep boundary parsing explicit.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * checks that an object contains no fields beyond its documented contract.
 * this prevents arbitrary personal data from entering persistent records.
 */
function hasOnly(value: Record<string, unknown>, keys: string[]): boolean {
	return Object.keys(value).every((key) => keys.includes(key));
}

/**
 * checks an integer year against the explicit supported configuration.
 * non-integers and unknown years are rejected without coercion.
 */
function isSupportedYear(value: unknown, config: DemoConfig): value is number {
	return Number.isInteger(value) && config.years.includes(value as number);
}

/**
 * accepts only the documented phase labels.
 * the finite vocabulary prevents free-form category data from being stored.
 */
function isPhase(value: unknown): value is "counts" | "scores" {
	return value === "counts" || value === "scores";
}

/**
 * parses an exact-length tuple of bounded integers.
 * rejects strings, fractional values, negative values, and oversized entries.
 */
function parseTuple(
	value: unknown,
	length: number,
	maximum: number,
): number[] | undefined {
	if (!Array.isArray(value) || value.length !== length) return undefined;
	if (
		!value.every(
			(item) => Number.isInteger(item) && item >= 0 && item <= maximum,
		)
	)
		return undefined;
	return value as number[];
}
