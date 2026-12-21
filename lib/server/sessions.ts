/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Collection } from "mongodb";
import type { NextRequest } from "next/server";
import { getConfig } from "./config";
import { getCollection } from "./database";

/** identifies one server-owned demo session and its trusted principal. */
export type DemoSession = {
	role: "applicant" | "veteran";
	profile?: string;
	expiresAt: Date;
};

type StoredSession = DemoSession & { _id: string };

/**
 * creates a new opaque session and stores only its digest.
 * the clear token is returned once for an http-only cookie; storage failures propagate.
 */
export async function createSession(
	session: Omit<DemoSession, "expiresAt">,
): Promise<string> {
	const token = randomBytes(32).toString("base64url");
	const record: StoredSession = {
		_id: tokenDigest(token),
		...session,
		expiresAt: new Date(Date.now() + 60 * 60 * 1000),
	};
	const sessions = await sessionCollection();
	await sessions.insertOne(record);
	return token;
}

/**
 * resolves a valid cookie to its server-owned principal.
 * expired, malformed, and unknown cookies return no session without exposing storage data.
 */
export async function readSession(
	request: NextRequest,
): Promise<DemoSession | undefined> {
	const token = request.cookies.get("demo_session")?.value;
	if (!token || !/^[A-Za-z0-9_-]{40,50}$/.test(token)) return undefined;
	const sessions = await sessionCollection();
	const record = await sessions.findOne({
		_id: tokenDigest(token),
		expiresAt: { $gt: new Date() },
	});
	if (!record) return undefined;
	return {
		role: record.role,
		profile: record.profile,
		expiresAt: record.expiresAt,
	};
}

/**
 * checks the local operator secret without accepting a role from request data.
 * comparison uses equal-length digests to avoid length-dependent secret comparison.
 */
export function matchesVeteranSecret(candidate: unknown): boolean {
	const expected = getConfig().veteranSecret;
	if (typeof candidate !== "string" || candidate.length > 256) return false;
	const actualDigest = createHash("sha256").update(candidate).digest();
	const expectedDigest = createHash("sha256").update(expected).digest();
	return timingSafeEqual(actualDigest, expectedDigest);
}

/**
 * hashes a bearer token before it reaches persistent storage.
 * the digest is stable for lookup and never reveals the cookie value.
 */
function tokenDigest(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

/**
 * returns the session collection and applies expiration cleanup at the database boundary.
 * index creation is idempotent; database errors remain visible to the sanitized route boundary.
 */
async function sessionCollection(): Promise<Collection<StoredSession>> {
	const sessions = await getCollection<StoredSession>("demo_sessions");
	await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
	return sessions;
}
