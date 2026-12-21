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
	calculateLeaderboard,
	MAX_ELIGIBLE_RECORDS,
	parseLeaderboardPage,
	parseScope,
	type Submission,
} from "@/lib/server/submissions";

export const runtime = "nodejs";

/**
 * returns one applicant-only page ranked against the entire eligible cohort.
 * exact year and phase scope are applied before ranking and the record ceiling is explicit.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	try {
		const session = await authorize(request, "applicant");
		if (!session?.profile) return failure(401);
		const config = getConfig();
		const scope = parseScope(
			request.nextUrl.searchParams.get("year"),
			request.nextUrl.searchParams.get("phase"),
			config,
		);
		const page = parseLeaderboardPage(request.nextUrl.searchParams.get("page"));
		if (!scope || page === undefined) return failure(400);
		const submissions = await getCollection<Submission>("demo_submissions");
		const records = await submissions
			.find(scope)
			.limit(MAX_ELIGIBLE_RECORDS + 1)
			.toArray();
		if (records.length > MAX_ELIGIBLE_RECORDS) return failure(503);
		const leaderboard = calculateLeaderboard(records, session.profile, page);
		if (!leaderboard) return failure(503);
		return NextResponse.json(leaderboard);
	} catch {
		return failure(500);
	}
}
