/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { type NextRequest, NextResponse } from "next/server";
import { demoEnabled, failure, readJson, sameOrigin } from "@/lib/server/http";
import { createSession, matchesVeteranSecret } from "@/lib/server/sessions";

export const runtime = "nodejs";

/**
 * creates a server-owned session for one documented synthetic applicant or operator.
 * rejects cross-origin, malformed, oversized, or unauthorized requests before storage.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	if (!sameOrigin(request)) return failure(403);
	const body = await readJson(request);
	if (!body.ok) return failure(body.status);
	if (!isRecord(body.value)) return failure(400);

	let session:
		| { role: "applicant"; profile: string }
		| { role: "veteran" }
		| undefined;
	if (
		body.value.kind === "applicant" &&
		isApplicant(body.value.profile) &&
		hasKeys(body.value, ["kind", "profile"])
	) {
		session = { role: "applicant", profile: body.value.profile };
	}
	if (
		body.value.kind === "veteran" &&
		hasKeys(body.value, ["kind", "secret"]) &&
		matchesVeteranSecret(body.value.secret)
	) {
		session = { role: "veteran" };
	}
	if (!session) return failure(401);

	try {
		const token = await createSession(session);
		const response = new NextResponse(null, { status: 204 });
		response.cookies.set("demo_session", token, {
			httpOnly: true,
			sameSite: "strict",
			secure: process.env.NODE_ENV === "production",
			path: "/",
			maxAge: 3600,
		});
		return response;
	} catch {
		return failure(500);
	}
}

/**
 * checks whether decoded input is a non-null record.
 * arrays and scalar values cannot represent the session contract.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * restricts applicant access to the documented synthetic profiles.
 * user-provided labels or personal fields are never accepted as identities.
 */
function isApplicant(value: unknown): value is string {
	return (
		typeof value === "string" && /^demo-applicant-(0[1-9]|1[0-2])$/.test(value)
	);
}

/**
 * rejects unknown request keys to prevent unneeded data from being submitted.
 * all required keys are checked by the caller before this function is used.
 */
function hasKeys(value: Record<string, unknown>, keys: string[]): boolean {
	return (
		Object.keys(value).length === keys.length &&
		keys.every((key) => key in value)
	);
}
