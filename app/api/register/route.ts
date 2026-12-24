/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import {
	parseRegistrationBody,
	parseVeteranBody,
} from "@/lib/server/parsers.mts";
import {
	admitAttempt,
	isVeteranCode,
	registerMember,
} from "@/lib/server/registration";
import {
	isSameOrigin,
	readBody,
	refuse,
	reportFailure,
} from "@/lib/server/request";
import { getSettings } from "@/lib/server/settings";

const MAXIMUM_BYTES = 16_384;

/**
 * registers an applicant with a first result, or a veteran with the class code.
 * @param request registration form as JSON.
 * @returns session cookies on success, or a coded refusal.
 */
export async function POST(request: Request): Promise<Response> {
	try {
		if (!isSameOrigin(request)) return refuse(403, "forbidden");
		if (!(await admitAttempt(request.headers))) {
			return refuse(429, "too_many_attempts");
		}
		const body = await readBody(request, MAXIMUM_BYTES);
		if (!body) return refuse(400, "invalid_request");
		return await register(body.toString("utf8"));
	} catch (error) {
		return reportFailure(error);
	}
}

/**
 * chooses the account type from the exact set of submitted fields.
 * @param text bounded JSON text.
 * @returns the registration outcome.
 */
async function register(text: string): Promise<Response> {
	const veteran = parseVeteranBody(text);
	if (veteran.ok) {
		if (!isVeteranCode(veteran.value.code)) return refuse(403, "wrong_code");
		const response = await registerMember(veteran.value, "veteran", null);
		return response ?? refuse(409, "taken");
	}
	const applicant = parseRegistrationBody(text, getSettings().years);
	if (!applicant.ok) return refuse(400, "invalid_request");
	const { result, ...profile } = applicant.value;
	const response = await registerMember(profile, "applicant", result);
	return response ?? refuse(409, "taken");
}
