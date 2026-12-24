/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import { getAuth } from "@/lib/server/auth";
import { refuse, reportFailure } from "@/lib/server/request";

const OPEN_PATHS = new Set([
	"/api/auth/sign-in/email",
	"/api/auth/sign-in/username",
	"/api/auth/sign-out",
]);

/**
 * exposes only sign-in and sign-out from the auth library.
 * registration has its own route because it also stores a profile.
 * @param request incoming auth request.
 * @returns the library response, or a refusal for any other operation.
 */
export async function POST(request: Request): Promise<Response> {
	if (!OPEN_PATHS.has(new URL(request.url).pathname)) {
		return refuse(404, "not_found");
	}
	try {
		const auth = await getAuth();
		return await auth.handler(request);
	} catch (error) {
		return reportFailure(error);
	}
}
