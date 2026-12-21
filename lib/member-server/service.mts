/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** orchestrates member registration and sign-in through injected ports. */

import {
	type MemberResult,
	parseRegistrationBody,
	parseSignInBody,
	type RegistrationInput,
	type SignInInput,
} from "./parsers.mts";

/** references an auth-library credential that is not yet active. */
export type PendingCredential = {
	/** opaque auth-owned reference used only by injected ports. */
	reference: string;
};

/** contains only normalized credentials needed by the auth adapter. */
export type AuthRegistrationInput = Pick<
	RegistrationInput,
	"email" | "username" | "password"
>;

/** stores the private profile and initial result in one atomic operation. */
export type AtomicRegistrationInput = {
	/** pending auth identity bound to the private profile. */
	pendingCredential: PendingCredential;
	/** private profile fields, excluding email and password. */
	profile: {
		/** immutable public leaderboard handle. */
		username: string;
		/** private real name. */
		fullName: string;
		/** private contact phone. */
		phone: string;
	};
	/** complete count-only or official-score-only first result. */
	result: MemberResult;
};

/** describes an atomic commit with explicit abort and unknown outcomes. */
export type AtomicCommitResult =
	| { ok: true }
	| { ok: false; outcome: "not_committed" | "unknown" };

/** confirms registration is ready for the established verification flow. */
export type MemberRegistrationReceipt = {
	/** identifies the account as pending email verification, not sign-in. */
	state: "verification_pending";
};

/** defines auth-provider operations without implementing credentials or sessions. */
export type MemberAuthPort<Session> = {
	/** creates an inactive auth identity with no session. */
	createPendingCredential(
		input: AuthRegistrationInput,
	): Promise<PendingCredential>;
	/** starts email verification for a fully persisted pending identity. */
	requestEmailVerification(credential: PendingCredential): Promise<void>;
	/** discards a credential only after a confirmed atomic persistence abort. */
	discardPendingCredential(credential: PendingCredential): Promise<void>;
	/** authenticates an active, verified identity and returns its provider session. */
	authenticateAndCreateSession(input: SignInInput): Promise<Session>;
};

/** defines member persistence operations for registration and sign-in. */
export type MemberPersistencePort = {
	/** checks verified active membership without exposing auth records. */
	hasActiveMembership(identifier: string): Promise<boolean>;
	/**
	 * persists profile and first result together or reports an explicit outcome.
	 * an unknown outcome must never be treated as a confirmed abort.
	 */
	commitRegistrationAtomically(
		input: AtomicRegistrationInput,
	): Promise<AtomicCommitResult>;
};

/** lists sanitized service failures without provider or storage diagnostics. */
export type MemberServiceError =
	| "invalid_request"
	| "registration_unavailable"
	| "cleanup_unavailable"
	| "registration_outcome_unknown"
	| "verification_unavailable"
	| "authentication_failed";

/** returns provider sessions or a safe typed failure. */
export type MemberServiceResult<Value> =
	| { ok: true; value: Value }
	| { ok: false; code: MemberServiceError };

/** exposes raw-body registration and sign-in use cases to a future route. */
export type MemberAuthService<Session> = {
	/** validates and saves a complete first result before email verification. */
	register(
		rawBody: string,
	): Promise<MemberServiceResult<MemberRegistrationReceipt>>;
	/** validates one identifier and delegates authentication to the auth port. */
	signIn(rawBody: string): Promise<MemberServiceResult<Session>>;
};

/**
 * validates a persistence outcome returned across the injected port boundary.
 * @param value unknown runtime result from the persistence adapter.
 * @returns whether the result is a supported atomic commit outcome.
 */
function isAtomicCommitResult(value: unknown): value is AtomicCommitResult {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return false;
	}

	const result = value as Record<string, unknown>;
	return (
		result.ok === true ||
		(result.ok === false &&
			(result.outcome === "not_committed" || result.outcome === "unknown"))
	);
}

/**
 * creates registration and sign-in operations from explicit external ports.
 * validates every body before any mutation and never logs values or errors.
 * registration commits the complete profile and first result before verification.
 * @param auth established authentication adapter supplied by the application.
 * @param persistence application persistence adapter with one atomic commit method.
 * @param allowedYears explicit ENEM year allowlist supplied by the application.
 * @returns narrow use cases with typed, sanitized outcomes.
 */
export function createMemberAuthService<Session>(
	auth: MemberAuthPort<Session>,
	persistence: MemberPersistencePort,
	allowedYears: readonly number[],
): MemberAuthService<Session> {
	const yearAllowlist = Object.freeze([...allowedYears]);

	return {
		/**
		 * stores a complete profile and result before starting verification.
		 * pending credentials are discarded only after a confirmed storage abort.
		 * no registration session is issued before email verification.
		 * @param rawBody untrusted registration JSON text.
		 * @returns verification-pending receipt or a safe typed failure.
		 */
		async register(
			rawBody: string,
		): Promise<MemberServiceResult<MemberRegistrationReceipt>> {
			const parsed = parseRegistrationBody(rawBody, yearAllowlist);
			if (!parsed.ok) {
				return { ok: false, code: "invalid_request" };
			}

			const credentialInput: AuthRegistrationInput = {
				email: parsed.value.email,
				username: parsed.value.username,
				password: parsed.value.password,
			};
			let pendingCredential: PendingCredential;
			try {
				pendingCredential = await auth.createPendingCredential(credentialInput);
			} catch {
				return { ok: false, code: "registration_unavailable" };
			}

			const commitOutcome = await commitRegistration(
				persistence,
				pendingCredential,
				parsed.value,
			);
			if (commitOutcome === "unknown") {
				return { ok: false, code: "registration_outcome_unknown" };
			}
			if (commitOutcome === "not_committed") {
				return discardPending(auth, pendingCredential);
			}

			try {
				await auth.requestEmailVerification(pendingCredential);
				return { ok: true, value: { state: "verification_pending" } };
			} catch {
				return { ok: false, code: "verification_unavailable" };
			}
		},
		/**
		 * checks durable verified membership before asking auth for a session.
		 * @param rawBody untrusted sign-in JSON text.
		 * @returns provider-owned session or the same safe failure for bad credentials.
		 */
		async signIn(rawBody: string): Promise<MemberServiceResult<Session>> {
			const parsed = parseSignInBody(rawBody);
			if (!parsed.ok) {
				return { ok: false, code: "invalid_request" };
			}

			try {
				const memberActive = await persistence.hasActiveMembership(
					parsed.value.identifier,
				);
				if (!memberActive) {
					return { ok: false, code: "authentication_failed" };
				}
				const session = await auth.authenticateAndCreateSession(parsed.value);
				return { ok: true, value: session };
			} catch {
				return { ok: false, code: "authentication_failed" };
			}
		},
	};
}

/**
 * performs the one persistence operation and classifies ambiguous failures safely.
 * @param persistence injected atomic registration adapter.
 * @param credential pending auth credential bound to the registration.
 * @param registration fully parsed registration request.
 * @returns committed, confirmed abort, or unknown outcome.
 */
async function commitRegistration(
	persistence: MemberPersistencePort,
	credential: PendingCredential,
	registration: RegistrationInput,
): Promise<"committed" | "not_committed" | "unknown"> {
	try {
		const outcome = await persistence.commitRegistrationAtomically({
			pendingCredential: credential,
			profile: {
				username: registration.username,
				fullName: registration.fullName,
				phone: registration.phone,
			},
			result: registration.result,
		});
		if (!isAtomicCommitResult(outcome)) {
			return "unknown";
		}
		if (outcome.ok) {
			return "committed";
		}
		return outcome.outcome;
	} catch {
		return "unknown";
	}
}

/**
 * removes a pending credential only after storage confirms no commit occurred.
 * @param auth injected established-auth adapter.
 * @param credential pending auth credential to discard.
 * @returns a sanitized registration failure or cleanup-specific failure.
 */
async function discardPending<Session>(
	auth: MemberAuthPort<Session>,
	credential: PendingCredential,
): Promise<MemberServiceResult<Session>> {
	try {
		await auth.discardPendingCredential(credential);
		return { ok: false, code: "registration_unavailable" };
	} catch {
		return { ok: false, code: "cleanup_unavailable" };
	}
}
