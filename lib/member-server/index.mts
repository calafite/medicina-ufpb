/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** exposes strict member parsers, injected use cases, and safe row projection. */

export type {
	MemberResult,
	ParseResult,
	RegistrationInput,
	SignInInput,
} from "./parsers.mts";
export { parseRegistrationBody, parseSignInBody } from "./parsers.mts";
export type { LeaderboardRow } from "./projection.mts";
export { projectLeaderboardRow } from "./projection.mts";
export type {
	AtomicCommitResult,
	AtomicRegistrationInput,
	AuthRegistrationInput,
	MemberAuthPort,
	MemberAuthService,
	MemberPersistencePort,
	MemberRegistrationReceipt,
	MemberServiceError,
	MemberServiceResult,
	PendingCredential,
} from "./service.mts";
export { createMemberAuthService } from "./service.mts";
