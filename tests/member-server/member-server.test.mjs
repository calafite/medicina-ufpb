/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** verifies member request parsing with synthetic, non-persistent fixtures. */

import assert from "node:assert/strict";
import test from "node:test";
import {
	parseRegistrationBody,
	parseSignInBody,
} from "../../lib/member-server/parsers.mts";

const ALLOWED_YEARS = [2026, 2027];
const VALID_REGISTRATION = {
	email: "aluno@example.edu",
	username: "Aluno_1",
	password: "Hypothetical-Password-202",
	fullName: "Ana Maria",
	phone: "+55 11 91234-5678",
	result: {
		year: 2026,
		phase: "counts",
		counts: [40, 42, 39, 41],
	},
};

/**
 * normalizes identifiers and preserves the selected count-only result.
 */
test("registration parses exact count payload", function parseExactCountRegistration() {
	const result = parseRegistrationBody(
		JSON.stringify({
			email: " Student@example.edu ",
			username: "Pessoa_1",
			password: "Hypothetical-Password-123",
			fullName: " Ana Maria ",
			phone: " +55 (11) 91234-5678 ",
			result: {
				year: 2026,
				phase: "counts",
				counts: [40, 42, 39, 41],
			},
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, {
		ok: true,
		value: {
			email: "student@example.edu",
			username: "pessoa_1",
			password: "Hypothetical-Password-123",
			fullName: "Ana Maria",
			phone: "+55 (11) 91234-5678",
			result: {
				year: 2026,
				phase: "counts",
				counts: [40, 42, 39, 41],
			},
		},
	});
});

/**
 * accepts the objective and essay score ceilings in integer hundredths.
 */
test("registration parses exact official-score payload", function parseExactScoreRegistration() {
	const result = parseRegistrationBody(
		JSON.stringify({
			email: " RESULTS@example.edu ",
			username: "FirstScores",
			password: "Hypothetical-Password-456",
			fullName: "Joana Silva",
			phone: "+55 21 91234-5678",
			result: {
				year: 2027,
				phase: "scores",
				scores: [120000, 90000, 100001, 110000, 100000],
			},
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, {
		ok: true,
		value: {
			email: "results@example.edu",
			username: "firstscores",
			password: "Hypothetical-Password-456",
			fullName: "Joana Silva",
			phone: "+55 21 91234-5678",
			result: {
				year: 2027,
				phase: "scores",
				scores: [120000, 90000, 100001, 110000, 100000],
			},
		},
	});
});

/**
 * normalizes an ascii username and preserves the entered password exactly.
 */
test("sign-in parses one normalized username identifier", function parseUsernameSignIn() {
	assert.deepEqual(
		parseSignInBody(
			JSON.stringify({
				identifier: " Member_One ",
				password: " password phrase 123 ",
			}),
		),
		{
			ok: true,
			value: {
				identifier: "member_one",
				password: " password phrase 123 ",
			},
		},
	);
});

/**
 * rejects an email local part beyond the standard byte bound.
 */
test("registration rejects oversized email local part", function rejectLongEmailLocalPart() {
	const result = parseRegistrationBody(
		JSON.stringify({
			email: `${"a".repeat(65)}@example.edu`,
			username: "pessoa_2",
			password: "Hypothetical-Password-789",
			fullName: "Ana Costa",
			phone: "+55 31 91234-5678",
			result: { year: 2026, phase: "counts", counts: [40, 42, 39, 41] },
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects an email local part with adjacent dots.
 */
test("registration rejects adjacent email dots", function rejectAdjacentEmailDots() {
	const result = parseRegistrationBody(
		JSON.stringify({
			email: "first..last@example.edu",
			username: "pessoa_3",
			password: "Hypothetical-Password-101",
			fullName: "Joana Costa",
			phone: "+55 41 91234-5678",
			result: { year: 2026, phase: "counts", counts: [40, 42, 39, 41] },
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects a leading dot in the email local part.
 */
test("registration rejects leading email local dot", function rejectLeadingEmailDot() {
	const result = parseRegistrationBody(
		JSON.stringify({
			email: ".first@example.edu",
			username: "pessoa_4",
			password: "Hypothetical-Password-111",
			fullName: "Lia Santos",
			phone: "+55 81 91234-5678",
			result: { year: 2026, phase: "counts", counts: [40, 42, 39, 41] },
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects role and other unknown registration fields at the boundary.
 */
test("registration rejects unknown role field", function rejectRoleField() {
	const result = parseRegistrationBody(
		JSON.stringify({ ...VALID_REGISTRATION, role: "veteran" }),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects count and score values mixed in one initial result.
 */
test("registration rejects mixed result phases", function rejectMixedResultPhases() {
	const result = parseRegistrationBody(
		JSON.stringify({
			...VALID_REGISTRATION,
			result: {
				year: 2026,
				phase: "counts",
				counts: [40, 42, 39, 41],
				scores: [90000, 91000, 92000, 93000, 94000],
			},
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects an objective score one hundredth above its ceiling.
 */
test("registration rejects objective score overage", function rejectObjectiveOverage() {
	const result = parseRegistrationBody(
		JSON.stringify({
			...VALID_REGISTRATION,
			result: {
				year: 2027,
				phase: "scores",
				scores: [120001, 90000, 90000, 90000, 100000],
			},
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects a redação score one hundredth above its ceiling.
 */
test("registration rejects essay score overage", function rejectEssayOverage() {
	const result = parseRegistrationBody(
		JSON.stringify({
			...VALID_REGISTRATION,
			result: {
				year: 2027,
				phase: "scores",
				scores: [120000, 90000, 90000, 90000, 100001],
			},
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects an at-sign identifier that is not a valid email.
 */
test("sign-in rejects malformed email identifier", function rejectMalformedEmailIdentifier() {
	const result = parseSignInBody(
		JSON.stringify({
			identifier: "member@@example.edu",
			password: "Hypothetical-Password-303",
		}),
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});

/**
 * rejects bodies that exceed the fixed UTF-8 byte ceiling.
 */
test("registration rejects oversized request body", function rejectOversizedBody() {
	const rawBody = `${JSON.stringify(VALID_REGISTRATION)}${" ".repeat(16 * 1024)}`;

	assert.deepEqual(parseRegistrationBody(rawBody, ALLOWED_YEARS), {
		ok: false,
		code: "invalid_request",
	});
});

/**
 * normalizes a sign-in email using the registration email rules.
 */
test("sign-in normalizes email identifier", function normalizeEmailSignIn() {
	assert.deepEqual(
		parseSignInBody(
			JSON.stringify({
				identifier: " STUDENT@EXAMPLE.EDU ",
				password: "Hypothetical-Password-505",
			}),
		),
		{
			ok: true,
			value: {
				identifier: "student@example.edu",
				password: "Hypothetical-Password-505",
			},
		},
	);
});

/**
 * rejects an objective count one above its inclusive maximum.
 */
test("registration rejects count overage", function rejectCountOverage() {
	const result = parseRegistrationBody(
		JSON.stringify({
			...VALID_REGISTRATION,
			result: { year: 2026, phase: "counts", counts: [46, 42, 39, 41] },
		}),
		ALLOWED_YEARS,
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
});
