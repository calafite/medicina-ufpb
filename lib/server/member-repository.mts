/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** owns complete member profiles and first results in one mongo document. */

import { type Collection, type Document, ObjectId } from "mongodb";
import type {
	AtomicCommitResult,
	AtomicRegistrationInput,
} from "../member-server/service.mts";

/** defines the repository operations needed by member registration and sign-in. */
export type MongoMemberRepository = {
	/** provisions durable uniqueness indexes before auth operations begin. */
	ensureIndexes(): Promise<void>;
	/** stores the pending profile and complete first result in one insert. */
	commitRegistrationAtomically(
		input: AtomicRegistrationInput,
	): Promise<AtomicCommitResult>;
	/** checks active status by library-owned identity id. */
	isActiveMember(authUserId: string): Promise<boolean>;
	/** checks verified identity and active membership by normalized identifier. */
	hasActiveMembership(identifier: string): Promise<boolean>;
	/** activates a pending member after successful library email verification. */
	activateMembership(authUserId: string): Promise<void>;
};

/** represents the app-owned private membership document. */
type MemberDocument = Document & {
	/** stable Better Auth identity reference. */
	authUserId: string;
	/** private applicant name. */
	fullName: string;
	/** private applicant phone. */
	phone: string;
	/** complete initial counts or official score result. */
	result: AtomicRegistrationInput["result"];
	/** pending or active membership state controlled by verification. */
	status: "pending_verification" | "active";
	/** server-assigned creation time. */
	createdAt: Date;
};

/** restricts auth collection reads to identity and verification state. */
type AuthUserLookup = Document & {
	/** library-owned normalized email. */
	email?: unknown;
	/** library-owned normalized username. */
	username?: unknown;
	/** library-owned verification flag. */
	emailVerified?: unknown;
};

const MEMBER_ID_INDEX = "member_auth_user_unique";
const ACTIVE_STATUS = "active";
const PENDING_STATUS = "pending_verification";

/**
 * creates a Mongo-backed implementation of the registration persistence port.
 * profile and first result are written together in one atomic document insert.
 * auth identity data is only read for session eligibility and remains library-owned.
 * @param members app-owned membership collection.
 * @param authUsers Better Auth collection used for restricted identity lookup.
 * @returns an atomic persistence port with explicit outcome reporting.
 */
export function createMongoMemberRepository(
	members: Collection<MemberDocument>,
	authUsers: Collection<AuthUserLookup>,
): MongoMemberRepository {
	/**
	 * reads only the active membership bit needed by session authorization.
	 * @param authUserId trusted id returned by Better Auth.
	 * @returns whether a complete membership is active.
	 */
	async function isActiveMember(authUserId: string): Promise<boolean> {
		const member = await members.findOne(
			{ authUserId, status: ACTIVE_STATUS },
			{ projection: { _id: 1 } },
		);
		return member !== null;
	}

	return {
		/** provisions a unique member identity index before any registration writes. */
		async ensureIndexes(): Promise<void> {
			await members.createIndex(
				{ authUserId: 1 },
				{ name: MEMBER_ID_INDEX, unique: true },
			);
			await authUsers.createIndexes([
				{ key: { email: 1 }, name: "member_auth_email_unique", unique: true },
				{
					key: { username: 1 },
					name: "member_auth_username_unique",
					unique: true,
					partialFilterExpression: { username: { $type: "string" } },
				},
			]);
		},
		isActiveMember,
		/**
		 * inserts all private profile and first-result fields as one document.
		 * @param input fully parsed registration values and pending auth id.
		 * @returns committed, confirmed duplicate, or unknown storage outcome.
		 */
		async commitRegistrationAtomically(
			input: AtomicRegistrationInput,
		): Promise<AtomicCommitResult> {
			if (
				typeof input.pendingCredential.reference !== "string" ||
				input.pendingCredential.reference.length < 1 ||
				input.pendingCredential.reference.length > 128
			) {
				return { ok: false, outcome: "not_committed" };
			}
			const member: MemberDocument = {
				authUserId: input.pendingCredential.reference,
				fullName: input.profile.fullName,
				phone: input.profile.phone,
				result: structuredClone(input.result),
				status: PENDING_STATUS,
				createdAt: new Date(),
			};
			try {
				await members.insertOne(member, {
					writeConcern: { w: "majority", wtimeoutMS: 3000 },
				});
				return { ok: true };
			} catch (error) {
				if (isDuplicateKey(error)) {
					return { ok: false, outcome: "not_committed" };
				}
				return { ok: false, outcome: "unknown" };
			}
		},
		/** checks a library identity and complete membership before sign-in. */
		async hasActiveMembership(identifier: string): Promise<boolean> {
			const identityField = identifier.includes("@") ? "email" : "username";
			const identity = await authUsers.findOne(
				{ [identityField]: identifier },
				{ projection: { _id: 1, emailVerified: 1 } },
			);
			if (
				!identity ||
				!(identity._id instanceof ObjectId) ||
				identity.emailVerified !== true
			) {
				return false;
			}
			return isActiveMember(identity._id.toHexString());
		},
		/** activates a membership only after Better Auth verified its email. */
		async activateMembership(authUserId: string): Promise<void> {
			const updated = await members.updateOne(
				{ authUserId, status: PENDING_STATUS },
				{ $set: { status: ACTIVE_STATUS } },
			);
			if (updated.matchedCount > 0) return;
			if (await isActiveMember(authUserId)) return;
			throw new Error("member activation unavailable");
		},
	};
}

/**
 * recognizes only MongoDB's explicit duplicate-key outcome as a confirmed abort.
 * network and write-concern failures remain unknown because the insert may exist.
 * @param error error raised by a MongoDB write.
 * @returns whether MongoDB confirmed a uniqueness conflict.
 */
function isDuplicateKey(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		(error as { code?: unknown }).code === 11000
	);
}
