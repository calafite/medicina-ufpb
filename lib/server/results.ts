/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** saves averages and builds the public ranking without private inputs. */

import { estimateAverage, type HitCounts } from "../model/enem-average.mts";
import {
	getStore,
	type MemberDocument,
	type Phase,
	type ResultDocument,
} from "./store";

/** carries one validated submission with its private inputs. */
export type Submission =
	| { year: number; phase: "counts"; counts: HitCounts; essay?: number }
	| { year: number; phase: "scores"; scores: readonly number[] };

/** exposes one public ranking line. */
export type BoardRow = {
	/** position, shared by equal averages. */
	rank: number;
	/** public name. */
	username: string;
	/** average in hundredths of a point. */
	averageHundredths: number;
	/** whether the line belongs to the viewer. */
	isMine: boolean;
};

/** describes the viewer's own result. */
export type Standing = {
	/** position among all results of the same year and phase. */
	rank: number;
	/** average in hundredths of a point. */
	averageHundredths: number;
	/** likely range, present only for estimates. */
	rangeHundredths: readonly [number, number] | null;
	/** whether the estimate relies on an expected essay grade. */
	usesEssay: boolean;
};

/** groups the ranking, its size, and the viewer's position. */
export type Board = {
	/** best results first, up to the display limit. */
	rows: readonly BoardRow[];
	/** number of results in this year and phase. */
	total: number;
	/** viewer's result, or null before a submission. */
	mine: Standing | null;
};

const BOARD_LIMIT = 100;
const OFFICIAL_SOURCE = "official-mean-v1";

/**
 * turns private inputs into the only values that are stored.
 * official grades are averaged with equal weights, as UFPB does, then dropped.
 * @param submission validated counts or official grades.
 * @returns the average with its range and source.
 */
export function summarize(
	submission: Submission,
): Pick<
	ResultDocument,
	| "averageHundredths"
	| "counts"
	| "expectedEssay"
	| "rangeHundredths"
	| "source"
> {
	if (submission.phase === "scores") {
		const total = submission.scores.reduce((sum, score) => sum + score, 0);
		return {
			averageHundredths: Math.round(total / submission.scores.length),
			source: OFFICIAL_SOURCE,
		};
	}
	const { essay } = submission;
	const estimate = estimateAverage(submission.counts, essay ?? null);
	return {
		...(essay === undefined ? {} : { expectedEssay: essay }),
		counts: [...submission.counts],
		averageHundredths: estimate.pointHundredths,
		rangeHundredths: [estimate.lowerHundredths, estimate.upperHundredths],
		source: estimate.version,
	};
}

/**
 * assigns shared positions to equal averages in a sorted list.
 * @param averages averages from highest to lowest.
 * @returns one position per average.
 */
export function rankAverages(averages: readonly number[]): readonly number[] {
	const ranks: number[] = [];
	averages.forEach((average, index) => {
		const tied = index > 0 && averages[index - 1] === average;
		ranks.push(tied ? (ranks[index - 1] ?? index) : index + 1);
	});
	return ranks;
}

/**
 * creates or replaces one member's result for a year and phase.
 * @param member authenticated owner of the result.
 * @param submission validated private inputs.
 * @returns after MongoDB confirms the write.
 */
export async function saveResult(
	member: MemberDocument,
	submission: Submission,
): Promise<void> {
	const { results } = await getStore();
	const { year, phase } = submission;
	const document: ResultDocument = {
		userId: member.userId,
		username: member.username,
		year,
		phase,
		...summarize(submission),
		updatedAt: new Date(),
	};
	await results.replaceOne({ userId: member.userId, year, phase }, document, {
		upsert: true,
	});
}

/**
 * reads the best results and the viewer's position with indexed queries.
 * private inputs are excluded by the projection, not by later filtering.
 * @param year ENEM year.
 * @param phase estimates or official averages.
 * @param viewerId account identifier of the signed-in member.
 * @returns the ranking for display.
 */
export async function readBoard(
	year: number,
	phase: Phase,
	viewerId: string,
): Promise<Board> {
	const { results } = await getStore();
	const scope = { year, phase };
	const [documents, total, own] = await Promise.all([
		results
			.find(scope, {
				projection: { _id: 0, userId: 1, username: 1, averageHundredths: 1 },
			})
			.sort({ averageHundredths: -1 })
			.limit(BOARD_LIMIT)
			.toArray(),
		results.countDocuments(scope),
		results.findOne({ ...scope, userId: viewerId }),
	]);
	const ranks = rankAverages(documents.map((row) => row.averageHundredths));
	const rows = documents.map((row, index) => ({
		rank: ranks[index] ?? index + 1,
		username: row.username,
		averageHundredths: row.averageHundredths,
		isMine: row.userId === viewerId,
	}));
	if (!own) return { rows, total, mine: null };
	const ahead = await results.countDocuments({
		...scope,
		averageHundredths: { $gt: own.averageHundredths },
	});
	return {
		rows,
		total,
		mine: {
			rank: ahead + 1,
			averageHundredths: own.averageHundredths,
			rangeHundredths: own.rangeHundredths ?? null,
			usesEssay: own.expectedEssay !== undefined,
		},
	};
}
