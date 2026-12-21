/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { type NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/lib/server/config";
import { getCollection } from "@/lib/server/database";
import {
	authorize,
	demoEnabled,
	failure,
	readJson,
	sameOrigin,
} from "@/lib/server/http";
import { parseSubmission, type Submission } from "@/lib/server/submissions";

export const runtime = "nodejs";

/**
 * saves one validated synthetic applicant result for its year and phase.
 * session identity is authoritative and storage enforces one record per scope.
 */
export async function PUT(request: NextRequest): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	if (!sameOrigin(request)) return failure(403);
	const session = await authorize(request, "applicant");
	if (!session?.profile) return failure(401);
	const body = await readJson(request);
	if (!body.ok) return failure(body.status);
	const config = getConfig();
	const parsed = parseSubmission(body.value, config);
	if (!parsed) return failure(400);

	try {
		const submissions = await getCollection<Submission>("demo_submissions");
		await submissions.createIndex(
			{ applicantId: 1, year: 1, phase: 1 },
			{ unique: true },
		);
		const now = new Date();
		await submissions.updateOne(
			{ applicantId: session.profile, year: parsed.year, phase: parsed.phase },
			{ $set: { ...parsed, updatedAt: now }, $setOnInsert: { createdAt: now } },
			{ upsert: true },
		);
		return new NextResponse(null, { status: 201 });
	} catch {
		return failure(500);
	}
}
