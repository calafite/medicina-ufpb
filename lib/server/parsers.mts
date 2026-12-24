/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-24
 */

/** defines strict member request types and their server-boundary parsers. */

import { isGrade } from "../model/enem-average.mts";

/** stores one validated first-result phase with no cross-phase fields. */
export type MemberResult =
	| {
			/** selected allowed ENEM year. */
			year: number;
			/** identifies the count-only result. */
			phase: "counts";
			/** four whole-number counts in objective-area order. */
			counts: [number, number, number, number];
			/** expected essay grade in hundredths, absent when unknown. */
			essay?: number;
	  }
	| {
			/** selected allowed ENEM year. */
			year: number;
			/** identifies the official-score-only result. */
			phase: "scores";
			/** five official integer-hundredths scores ending with redação. */
			scores: [number, number, number, number, number];
	  };

/** carries validated account and profile fields shared by every member. */
export type ProfileInput = {
	/** normalized account email. */
	email: string;
	/** normalized public username. */
	username: string;
	/** untrimmed password passed only to the auth adapter. */
	password: string;
	/** trimmed private profile name. */
	fullName: string;
	/** trimmed private contact phone. */
	phone: string;
};

/** adds the first result required from applicants. */
export type RegistrationInput = ProfileInput & {
	/** one complete, phase-specific first result. */
	result: MemberResult;
};

/** adds the class code required from veterans. */
export type VeteranInput = ProfileInput & {
	/** untrusted code compared by the server. */
	code: string;
};

/** carries one normalized sign-in identifier and an unchanged password. */
export type SignInInput = {
	/** normalized email or ascii username, distinguished by the at sign. */
	identifier: string;
	/** password forwarded only to the auth adapter. */
	password: string;
};

/** distinguishes parsed input from a safe public invalid-request category. */
export type ParseResult<Value> =
	| { ok: true; value: Value }
	| { ok: false; code: "invalid_request" };

const MAXIMUM_BODY_BYTES = 16 * 1024;
const MAXIMUM_EMAIL_LOCAL_LENGTH = 64;
const MAXIMUM_PASSWORD_LENGTH = 256;
const MAXIMUM_CODE_LENGTH = 128;
const PROFILE_KEYS = ["email", "username", "password", "fullName", "phone"];
const REGISTRATION_KEYS = [...PROFILE_KEYS, "result"];
const VETERAN_KEYS = [...PROFILE_KEYS, "code"];
const SIGN_IN_KEYS = ["identifier", "password"];
const COUNT_RESULT_KEYS = ["year", "phase", "counts"];
const SCORE_RESULT_KEYS = ["year", "phase", "scores"];
const EMAIL_PATTERN =
	/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/i;

/**
 * reads bounded JSON text and returns undefined for malformed or oversized input.
 * @param rawBody untrusted UTF-8 JSON text from the request boundary.
 * @returns decoded JSON or undefined when decoding or size validation fails.
 */
function readJson(rawBody: string): unknown | undefined {
	if (new TextEncoder().encode(rawBody).byteLength > MAXIMUM_BODY_BYTES) {
		return undefined;
	}

	try {
		return JSON.parse(rawBody) as unknown;
	} catch {
		return undefined;
	}
}

/**
 * accepts only non-null records and excludes arrays from request objects.
 * @param value unknown decoded JSON value.
 * @returns whether the value is a key-value record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * requires an object to contain exactly the expected own field names.
 * @param record decoded request record.
 * @param expected allowed field names for this request shape.
 * @returns whether no fields are missing or unknown.
 */
function hasExactKeys(
	record: Record<string, unknown>,
	expected: readonly string[],
): boolean {
	const actual = Object.keys(record);
	return (
		actual.length === expected.length &&
		expected.every((key) => Object.hasOwn(record, key))
	);
}

/**
 * trims and lowercases a bounded ascii email address.
 * @param value untrusted email field value.
 * @returns normalized email or undefined when invalid.
 */
function normalizeEmail(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const email = value.trim().toLowerCase();
	const separatorIndex = email.indexOf("@");
	const localPart = email.slice(0, separatorIndex);
	return email.length <= 254 &&
		separatorIndex > 0 &&
		separatorIndex <= MAXIMUM_EMAIL_LOCAL_LENGTH &&
		!localPart.startsWith(".") &&
		!localPart.endsWith(".") &&
		!email.includes("..") &&
		EMAIL_PATTERN.test(email)
		? email
		: undefined;
}

/**
 * trims and lowercases an ascii username that cannot be confused with email.
 * @param value untrusted username field value.
 * @returns normalized username or undefined when invalid.
 */
function normalizeUsername(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const username = value.trim();
	return USERNAME_PATTERN.test(username) ? username.toLowerCase() : undefined;
}

/**
 * selects email or ascii username normalization using the reserved at sign.
 * @param value untrusted sign-in identifier.
 * @returns normalized identifier or undefined when invalid.
 */
function normalizeIdentifier(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const identifier = value.trim();
	return identifier.includes("@")
		? normalizeEmail(identifier)
		: normalizeUsername(identifier);
}

/**
 * bounds a password without trimming or otherwise changing its value.
 * @param value untrusted password field value.
 * @param minimumLength lowest accepted number of Unicode code points.
 * @returns the original password or undefined when blank or out of bounds.
 */
function parsePassword(
	value: unknown,
	minimumLength: number,
): string | undefined {
	if (
		typeof value !== "string" ||
		value.trim().length === 0 ||
		Array.from(value).length < minimumLength ||
		Array.from(value).length > MAXIMUM_PASSWORD_LENGTH
	) {
		return undefined;
	}

	return value;
}

/**
 * detects characters that must not appear in a private profile name.
 * @param value normalized full-name text.
 * @returns whether the text contains an ascii control character.
 */
function hasControlCharacter(value: string): boolean {
	for (const character of value) {
		const codePoint = character.codePointAt(0);
		if (codePoint !== undefined && (codePoint < 32 || codePoint === 127)) {
			return true;
		}
	}

	return false;
}

/**
 * trims and bounds a private real name while rejecting control characters.
 * @param value untrusted full-name field value.
 * @returns normalized display name or undefined when invalid.
 */
function parseFullName(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const fullName = value.trim().normalize("NFC");
	const nameLength = Array.from(fullName).length;
	return nameLength > 0 && nameLength <= 120 && !hasControlCharacter(fullName)
		? fullName
		: undefined;
}

/**
 * trims and bounds a phone string without inventing a country prefix.
 * @param value untrusted phone field value.
 * @returns trimmed phone or undefined when its format or digit count is invalid.
 */
function parsePhone(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const phone = value.trim();
	const digitCount = phone.replace(/\D/g, "").length;
	return phone.length <= 32 &&
		/^\+?[0-9(). -]+$/.test(phone) &&
		digitCount >= 8 &&
		digitCount <= 15
		? phone
		: undefined;
}

/**
 * validates a count tuple without accepting strings, fractions, or extra areas.
 * @param value decoded phase counts.
 * @returns a four-value tuple in the inclusive zero-to-forty-five range.
 */
function isCountTuple(
	value: unknown,
): value is [number, number, number, number] {
	return (
		Array.isArray(value) &&
		value.length === 4 &&
		value.every((count) => Number.isInteger(count) && count >= 0 && count <= 45)
	);
}

/**
 * validates an allowed year and an exact count-only first-result object.
 * @param value decoded first-result candidate.
 * @param allowedYears configured ENEM year allowlist.
 * @returns a count result or undefined when invalid.
 */
function parseCountResult(
	value: unknown,
	allowedYears: readonly number[],
): MemberResult | undefined {
	const hasEssay = isRecord(value) && Object.hasOwn(value, "essay");
	const keys = hasEssay ? [...COUNT_RESULT_KEYS, "essay"] : COUNT_RESULT_KEYS;
	if (
		!isRecord(value) ||
		!hasExactKeys(value, keys) ||
		value.phase !== "counts" ||
		!Number.isInteger(value.year) ||
		!allowedYears.includes(Number(value.year)) ||
		!isCountTuple(value.counts)
	) {
		return undefined;
	}
	const { essay } = value;
	if (hasEssay && !isGrade(essay)) return undefined;

	return {
		year: Number(value.year),
		phase: "counts",
		counts: value.counts,
		...(isGrade(essay) ? { essay } : {}),
	};
}

/**
 * validates five grades from zero through one thousand points.
 * @param value decoded phase scores.
 * @returns a five-value tuple or undefined when any value is invalid.
 */
function isScoreTuple(
	value: unknown,
): value is [number, number, number, number, number] {
	return Array.isArray(value) && value.length === 5 && value.every(isGrade);
}

/**
 * validates an allowed year and exact five-score first-result object.
 * @param value decoded first-result candidate.
 * @param allowedYears configured ENEM year allowlist.
 * @returns an official-score result or undefined when invalid.
 */
function parseScoreResult(
	value: unknown,
	allowedYears: readonly number[],
): MemberResult | undefined {
	if (
		!isRecord(value) ||
		!hasExactKeys(value, SCORE_RESULT_KEYS) ||
		value.phase !== "scores" ||
		!Number.isInteger(value.year) ||
		!allowedYears.includes(Number(value.year)) ||
		!isScoreTuple(value.scores)
	) {
		return undefined;
	}

	return {
		year: Number(value.year),
		phase: "scores",
		scores: value.scores,
	};
}

/**
 * dispatches only the two supported, mutually exclusive result phases.
 * @param value decoded first-result candidate.
 * @param allowedYears configured ENEM year allowlist.
 * @returns a complete count or score result, or undefined when invalid.
 */
function parseFirstResult(
	value: unknown,
	allowedYears: readonly number[],
): MemberResult | undefined {
	if (!isRecord(value)) {
		return undefined;
	}

	if (value.phase === "counts") {
		return parseCountResult(value, allowedYears);
	}
	if (value.phase === "scores") {
		return parseScoreResult(value, allowedYears);
	}

	return undefined;
}

/**
 * validates the account and profile fields shared by both registrations.
 * @param record decoded request whose exact keys were already checked.
 * @returns normalized fields, or undefined when any field is invalid.
 */
function parseProfile(
	record: Record<string, unknown>,
): ProfileInput | undefined {
	const email = normalizeEmail(record.email);
	const username = normalizeUsername(record.username);
	const password = parsePassword(record.password, 8);
	const fullName = parseFullName(record.fullName);
	const phone = parsePhone(record.phone);
	if (
		email === undefined ||
		username === undefined ||
		password === undefined ||
		fullName === undefined ||
		phone === undefined
	) {
		return undefined;
	}
	return { email, username, password, fullName, phone };
}

/**
 * validates one complete applicant registration.
 * validates the whole body before returning any fields; nested keys are exact.
 * @param rawBody untrusted UTF-8 JSON text from the request boundary.
 * @param allowedYears configured ENEM years accepted by the service.
 * @returns normalized registration fields or a safe invalid-request result.
 */
export function parseRegistrationBody(
	rawBody: string,
	allowedYears: readonly number[],
): ParseResult<RegistrationInput> {
	const decodedBody = readJson(rawBody);
	if (!isRecord(decodedBody) || !hasExactKeys(decodedBody, REGISTRATION_KEYS)) {
		return { ok: false, code: "invalid_request" };
	}
	const profile = parseProfile(decodedBody);
	const result = parseFirstResult(decodedBody.result, allowedYears);
	return profile && result
		? { ok: true, value: { ...profile, result } }
		: { ok: false, code: "invalid_request" };
}

/**
 * validates one veteran registration without judging its code.
 * @param rawBody untrusted UTF-8 JSON text from the request boundary.
 * @returns normalized fields and the submitted code, or a safe refusal.
 */
export function parseVeteranBody(rawBody: string): ParseResult<VeteranInput> {
	const decodedBody = readJson(rawBody);
	if (!isRecord(decodedBody) || !hasExactKeys(decodedBody, VETERAN_KEYS)) {
		return { ok: false, code: "invalid_request" };
	}
	const profile = parseProfile(decodedBody);
	const { code } = decodedBody;
	return profile &&
		typeof code === "string" &&
		code.length > 0 &&
		code.length <= MAXIMUM_CODE_LENGTH
		? { ok: true, value: { ...profile, code: code.trim() } }
		: { ok: false, code: "invalid_request" };
}

/**
 * validates one later result sent by a signed-in applicant.
 * @param rawBody untrusted UTF-8 JSON text from the request boundary.
 * @param allowedYears configured ENEM years accepted by the service.
 * @returns the complete result or a safe refusal.
 */
export function parseResultBody(
	rawBody: string,
	allowedYears: readonly number[],
): ParseResult<MemberResult> {
	const result = parseFirstResult(readJson(rawBody), allowedYears);
	return result
		? { ok: true, value: result }
		: { ok: false, code: "invalid_request" };
}

/**
 * validates one raw sign-in body and normalizes its single identifier.
 * @param rawBody untrusted UTF-8 JSON text from the request boundary.
 * @returns normalized sign-in fields or a safe invalid-request result.
 */
export function parseSignInBody(rawBody: string): ParseResult<SignInInput> {
	const decodedBody = readJson(rawBody);
	if (!isRecord(decodedBody) || !hasExactKeys(decodedBody, SIGN_IN_KEYS)) {
		return { ok: false, code: "invalid_request" };
	}

	const identifier = normalizeIdentifier(decodedBody.identifier);
	const password = parsePassword(decodedBody.password, 1);
	if (identifier === undefined || password === undefined) {
		return { ok: false, code: "invalid_request" };
	}

	return { ok: true, value: { identifier, password } };
}
