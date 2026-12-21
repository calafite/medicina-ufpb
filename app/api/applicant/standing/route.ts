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
	MAX_ELIGIBLE_RECORDS,
	parseScope,
	type Submission,
} from "@/lib/server/submissions";

export const runtime = "nodejs";

/**
 * returns only the authenticated applicant's standing for one exact phase.
 * counts and official-score cohorts are queried separately and never combined.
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
		if (!scope) return failure(400);
		const submissions = await getCollection<Submission>("demo_submissions");
		const records = await submissions
			.find(scope)
			.limit(MAX_ELIGIBLE_RECORDS + 1)
			.toArray();
		if (records.length > MAX_ELIGIBLE_RECORDS) return failure(503);
		const standing = calculateStanding(
			records,
			session.profile,
			config.seatCount,
		);
		if (!standing) return failure(404);
		return NextResponse.json(standing);
	} catch {
		return failure(500);
	}
}
