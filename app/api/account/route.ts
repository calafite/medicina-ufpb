/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import { getMember } from "@/lib/server/auth";
import { removeAccount } from "@/lib/server/registration";
import { isSameOrigin, refuse, reportFailure } from "@/lib/server/request";

/**
 * erases the signed-in member with every stored result.
 * @param request same-origin request with a session cookie.
 * @returns an empty success, or a coded refusal.
 */
export async function DELETE(request: Request): Promise<Response> {
	try {
		if (!isSameOrigin(request)) return refuse(403, "forbidden");
		const member = await getMember(request.headers);
		if (!member) return refuse(401, "signed_out");
		await removeAccount(member.userId);
		return new Response(null, { status: 204 });
	} catch (error) {
		return reportFailure(error);
	}
}
