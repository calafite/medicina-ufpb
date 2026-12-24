/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import { getMember } from "@/lib/server/auth";
import { parseResultBody } from "@/lib/server/parsers.mts";
import {
	isSameOrigin,
	readBody,
	refuse,
	reportFailure,
} from "@/lib/server/request";
import { saveResult } from "@/lib/server/results";
import { getSettings } from "@/lib/server/settings";

const MAXIMUM_BYTES = 1_024;

/**
 * saves the signed-in applicant's counts or official grades.
 * @param request one result as JSON.
 * @returns an empty success, or a coded refusal.
 */
export async function PUT(request: Request): Promise<Response> {
	try {
		if (!isSameOrigin(request)) return refuse(403, "forbidden");
		const member = await getMember(request.headers);
		if (!member) return refuse(401, "signed_out");
		if (member.role !== "applicant") return refuse(403, "forbidden");
		const body = await readBody(request, MAXIMUM_BYTES);
		const result = body
			? parseResultBody(body.toString("utf8"), getSettings().years)
			: undefined;
		if (!result?.ok) return refuse(400, "invalid_request");
		await saveResult(member, result.value);
		return new Response(null, { status: 204 });
	} catch (error) {
		return reportFailure(error);
	}
}
