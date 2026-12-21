/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { type NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/server/config";
import { getCollection } from "@/lib/server/database";
import { authorize, demoEnabled, failure } from "@/lib/server/http";
import {
	calculateStanding,
	hasValidScores,
	parseScope,
	type Submission,
} from "@/lib/server/submissions";

export const runtime = "nodejs";

/**
 * lists only bounded synthetic submissions for an authorized veteran.
 * output omits storage identifiers, timestamps, cookies, and arbitrary personal fields.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	try {
		const session = await authorize(request, "veteran");
		if (!session) return failure(401);
		const config = getConfig();
		const scope = parseScope(
			request.nextUrl.searchParams.get("year"),
			request.nextUrl.searchParams.get("phase"),
			config,
		);
		if (!scope) return failure(400);
		const submissions = await getCollection<Submission>("demo_submissions");
		const records = await submissions
			.find(scope)
			.sort({ applicantId: 1 })
			.limit(100)
			.toArray();
		const eligible =
			scope.phase === "scores" ? records.filter(hasValidScores) : records;
		const entries = eligible.map((record) => ({
			profile: record.applicantId,
			counts: record.counts ?? null,
			scores: record.scores ?? null,
			rank:
				calculateStanding(records, record.applicantId, config.seatCount)
					?.rank ?? null,
			score:
				record.phase === "scores"
					? (record.scores?.reduce((total, score) => total + score, 0) ?? null)
					: (record.counts?.reduce((total, count) => total + count, 0) ?? null),
		}));
		return NextResponse.json({ ...scope, submissions: entries });
	} catch {
		return failure(500);
	}
}
