/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** creates accounts together with their private profile and first result. */

import { createHash, timingSafeEqual } from "node:crypto";
import { APIError } from "better-auth/api";
import { getAuth } from "./auth";
import type { ProfileInput } from "./parsers.mts";
import { type Submission, saveResult } from "./results";
import { getSettings } from "./settings";
import { getStore, type MemberDocument, type Role } from "./store";

const HOURLY_LIMIT = 30;
const HOUR_MS = 60 * 60 * 1000;

/**
 * creates an account and signs the new member in.
 * the account is removed when the profile or first result cannot be stored,
 * so a retry never meets a half-registered member.
 * @param profile validated private profile and password.
 * @param role access level chosen by the server.
 * @param submission first result, absent for veterans.
 * @returns a response with session cookies, or null when the name or email is taken.
 * @throws when storage fails after cleanup was attempted.
 */
export async function registerMember(
	profile: ProfileInput,
	role: Role,
	submission: Submission | null,
): Promise<Response | null> {
	const created = await createAccount(profile);
	if (!created) return null;
	const { user } = (await created.json()) as { user: { id: string } };
	const member: MemberDocument = {
		userId: user.id,
		username: profile.username,
		fullName: profile.fullName,
		email: profile.email,
		phone: profile.phone,
		role,
		createdAt: new Date(),
	};
	try {
		const { members } = await getStore();
		await members.insertOne({ ...member });
		if (submission) await saveResult(member, submission);
	} catch (error) {
		await removeAccount(user.id);
		throw error;
	}
	const headers = new Headers({ "cache-control": "no-store" });
	for (const cookie of created.headers.getSetCookie()) {
		headers.append("set-cookie", cookie);
	}
	return new Response(null, { status: 201, headers });
}

/**
 * asks the auth library for an account and an open session.
 * the library reports a taken name or email as a client error.
 * @param profile validated account fields.
 * @returns the library response, or null when the identity is taken.
 * @throws when the library or its storage fails.
 */
async function createAccount(profile: ProfileInput): Promise<Response | null> {
	const auth = await getAuth();
	try {
		const created = await auth.api.signUpEmail({
			body: {
				email: profile.email,
				username: profile.username,
				name: profile.username,
				password: profile.password,
			},
			asResponse: true,
		});
		if (created.ok) return created;
		if (created.status < 500) return null;
	} catch (error) {
		if (error instanceof APIError && error.statusCode < 500) return null;
		throw error;
	}
	throw new Error("account creation failed");
}

/**
 * deletes every record of an account, on request or after a failed registration.
 * @param userId account identifier owned by the auth library.
 * @returns after all deletions finish.
 */
export async function removeAccount(userId: string): Promise<void> {
	const [auth, { members, results }] = await Promise.all([
		getAuth(),
		getStore(),
	]);
	const { internalAdapter } = await auth.$context;
	await Promise.all([
		results.deleteMany({ userId }),
		members.deleteOne({ userId }),
		internalAdapter.deleteUser(userId),
	]);
}

/**
 * compares the veteran code without leaking its length or prefix through time.
 * @param code submitted code.
 * @returns whether it matches the configured code.
 */
export function isVeteranCode(code: string): boolean {
	return timingSafeEqual(digest(code), digest(getSettings().veteranCode));
}

/**
 * counts one registration attempt against an hourly limit per address.
 * only a keyed hash of the address is stored, and it expires by itself.
 * @param headers incoming request headers set by the hosting proxy.
 * @returns whether the attempt is within the limit.
 */
export async function admitAttempt(headers: Headers): Promise<boolean> {
	const { attempts } = await getStore();
	const address = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	const hour = Math.floor(Date.now() / HOUR_MS);
	const { authSecret } = getSettings();
	const key = digest(`${authSecret}:${address ?? "direct"}:${hour}`).toString(
		"hex",
	);
	const attempt = await attempts.findOneAndUpdate(
		{ key },
		{
			$inc: { count: 1 },
			$setOnInsert: { expiresAt: new Date((hour + 2) * HOUR_MS) },
		},
		{ upsert: true, returnDocument: "after" },
	);
	return (attempt?.count ?? 1) <= HOURLY_LIMIT;
}

/**
 * hashes text to a fixed length.
 * @param text private input.
 * @returns the SHA-256 digest.
 */
function digest(text: string): Buffer {
	return createHash("sha256").update(text).digest();
}
