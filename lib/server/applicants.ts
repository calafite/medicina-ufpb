/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** lists applicants for veterans without exposing subject performance. */

import { getStore, type Phase } from "./store";

/** joins one private profile with its averages. */
export type ApplicantRow = {
	/** account identifier owned by the auth library. */
	userId: string;
	/** public name. */
	username: string;
	/** private real name. */
	fullName: string;
	/** private contact address. */
	email: string;
	/** private phone. */
	phone: string;
	/** registration time. */
	createdAt: Date;
	/** average per phase for the selected year. */
	averages: Partial<Record<Phase, number>>;
};

/** holds one page of applicants. */
export type ApplicantPage = {
	/** newest applicants first. */
	rows: readonly ApplicantRow[];
	/** number of applicants on every page. */
	total: number;
	/** number of pages, at least one. */
	pages: number;
};

const PAGE_SIZE = 50;

/**
 * reads one page of applicants and their averages with two bounded queries.
 * the caller must already have checked that the viewer is a veteran.
 * @param year ENEM year.
 * @param page one-based page number.
 * @returns the page and its totals.
 */
export async function listApplicants(
	year: number,
	page: number,
): Promise<ApplicantPage> {
	const { members, results } = await getStore();
	const scope = { role: "applicant" as const };
	const [profiles, total] = await Promise.all([
		members
			.find(scope, { projection: { _id: 0, role: 0 } })
			.sort({ createdAt: -1 })
			.skip((page - 1) * PAGE_SIZE)
			.limit(PAGE_SIZE)
			.toArray(),
		members.countDocuments(scope),
	]);
	const averages = await results
		.find(
			{ year, userId: { $in: profiles.map((profile) => profile.userId) } },
			{ projection: { _id: 0, userId: 1, phase: 1, averageHundredths: 1 } },
		)
		.toArray();
	const rows = profiles.map((profile) => ({
		...profile,
		averages: Object.fromEntries(
			averages
				.filter((result) => result.userId === profile.userId)
				.map((result) => [result.phase, result.averageHundredths]),
		),
	}));
	return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
