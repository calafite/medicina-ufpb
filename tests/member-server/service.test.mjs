/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** verifies registration sequencing with controlled adapter fixtures. */

import assert from "node:assert/strict";
import test from "node:test";
import { createMemberAuthService } from "../../lib/member-server/service.mts";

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
const VALID_SIGN_IN_BODY = JSON.stringify({
	identifier: "Aluno_1",
	password: "Hypothetical-Password-202",
});

/**
 * builds test-only ports that record mutation order without external state.
 * @param events ordered service events collected by the current test.
 * @param registrations atomic payloads captured by the persistence fixture.
 * @param options test-only adapter outcomes for failure-path coverage.
 * @returns test-only auth and persistence ports.
 */
function createTestPorts(events, registrations, options = {}) {
	const pendingCredential = { reference: "fixture-credential" };
	const session = { opaqueFixture: "fixture-session" };
	const auth = {
		/** creates a synthetic pending credential for the service test. */
		async createPendingCredential() {
			events.push("pending-credential");
			if (options.pendingFails) {
				throw new Error("synthetic auth failure");
			}
			return pendingCredential;
		},
		/** begins verification without creating an active session. */
		async requestEmailVerification() {
			events.push("request-email-verification");
			if (options.verificationFails) {
				throw new Error("synthetic verification failure");
			}
		},
		/** records cleanup without touching a real auth provider. */
		async discardPendingCredential() {
			events.push("discard-pending");
			if (options.cleanupFails) {
				throw new Error("synthetic cleanup failure");
			}
		},
		/** records sign-in attempts without touching a real auth provider. */
		async authenticateAndCreateSession() {
			events.push("authenticate-and-session");
			if (options.authenticationFails) {
				throw new Error("synthetic sign-in failure");
			}
			return session;
		},
	};
	const persistence = {
		/** checks whether the normalized identity has active membership. */
		async hasActiveMembership() {
			events.push("check-active-membership");
			if (options.membershipFails) {
				throw new Error("synthetic membership lookup failure");
			}
			return options.memberActive ?? true;
		},
		/** records a single atomic profile-and-result operation. */
		async commitRegistrationAtomically(input) {
			events.push("atomic-commit");
			registrations.push(input);
			if (options.commitThrows) {
				throw new Error("synthetic persistence failure");
			}
			return options.commitOutcome ?? { ok: true };
		},
	};

	return { auth, persistence, pendingCredential, session };
}

/**
 * commits the whole registration before beginning email verification.
 */
test("registration commits before email verification", async function registerInOrder() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations);
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(
		JSON.stringify({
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
		}),
	);

	assert.deepEqual(result, {
		ok: true,
		value: { state: "verification_pending" },
	});
	assert.deepEqual(events, [
		"pending-credential",
		"atomic-commit",
		"request-email-verification",
	]);
	assert.deepEqual(registrations, [
		{
			pendingCredential: ports.pendingCredential,
			profile: {
				username: "aluno_1",
				fullName: "Ana Maria",
				phone: "+55 11 91234-5678",
			},
			result: {
				year: 2026,
				phase: "counts",
				counts: [40, 42, 39, 41],
			},
		},
	]);
});

/**
 * cleans the pending credential after a confirmed atomic abort.
 */
test("registration cleans pending credential after atomic abort", async function cleanupAfterAbort() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		commitOutcome: { ok: false, outcome: "not_committed" },
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "registration_unavailable" });
	assert.deepEqual(events, [
		"pending-credential",
		"atomic-commit",
		"discard-pending",
	]);
});

/**
 * avoids cleanup and activation when persistence cannot confirm its outcome.
 */
test("registration holds an unknown atomic outcome", async function holdUnknownCommit() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		commitOutcome: { ok: false, outcome: "unknown" },
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "registration_outcome_unknown" });
	assert.deepEqual(events, ["pending-credential", "atomic-commit"]);
});

/**
 * reports cleanup failure without activating or creating a session.
 */
test("registration reports pending cleanup failure", async function reportCleanupFailure() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		commitOutcome: { ok: false, outcome: "not_committed" },
		cleanupFails: true,
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "cleanup_unavailable" });
	assert.deepEqual(events, [
		"pending-credential",
		"atomic-commit",
		"discard-pending",
	]);
});

/**
 * keeps adapter exceptions out of public sign-in failures.
 */
test("sign-in returns a generic authentication failure", async function hideAuthFailure() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		authenticationFails: true,
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.signIn(VALID_SIGN_IN_BODY);

	assert.deepEqual(result, { ok: false, code: "authentication_failed" });
	assert.deepEqual(events, [
		"check-active-membership",
		"authenticate-and-session",
	]);
});

/**
 * blocks all adapter calls when registration fields fail boundary validation.
 */
test("registration rejects role before adapter calls", async function rejectRoleBeforePorts() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations);
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(
		JSON.stringify({ ...VALID_REGISTRATION, role: "veteran" }),
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
	assert.deepEqual(events, []);
	assert.deepEqual(registrations, []);
});

/**
 * avoids cleanup or activation after a persistence exception with unknown outcome.
 */
test("registration holds thrown persistence outcome", async function holdThrownCommit() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, { commitThrows: true });
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "registration_outcome_unknown" });
	assert.deepEqual(events, ["pending-credential", "atomic-commit"]);
});

/**
 * stops registration when the auth adapter cannot reserve a pending credential.
 */
test("registration stops after pending credential failure", async function stopAfterPendingFailure() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, { pendingFails: true });
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "registration_unavailable" });
	assert.deepEqual(events, ["pending-credential"]);
	assert.deepEqual(registrations, []);
});

/**
 * reports verification delivery failure without creating a session.
 */
test("registration reports verification failure", async function reportVerificationFailure() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		verificationFails: true,
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.register(JSON.stringify(VALID_REGISTRATION));

	assert.deepEqual(result, { ok: false, code: "verification_unavailable" });
	assert.deepEqual(events, [
		"pending-credential",
		"atomic-commit",
		"request-email-verification",
	]);
});

/**
 * avoids auth calls when sign-in input has an invalid at-sign identifier.
 */
test("sign-in rejects malformed identifier before auth", async function rejectIdentifierBeforeAuth() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations);
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.signIn(
		JSON.stringify({
			identifier: "member@@example.edu",
			password: "Hypothetical-Password-404",
		}),
	);

	assert.deepEqual(result, { ok: false, code: "invalid_request" });
	assert.deepEqual(events, []);
});

/**
 * refuses a valid password before auth when membership is not active.
 */
test("sign-in refuses inactive membership", async function refuseInactiveMember() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, { memberActive: false });
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.signIn(VALID_SIGN_IN_BODY);

	assert.deepEqual(result, { ok: false, code: "authentication_failed" });
	assert.deepEqual(events, ["check-active-membership"]);
});

/**
 * refuses sign-in if the durable membership check fails.
 */
test("sign-in fails closed on membership lookup error", async function refuseLookupFailure() {
	const events = [];
	const registrations = [];
	const ports = createTestPorts(events, registrations, {
		membershipFails: true,
	});
	const service = createMemberAuthService(
		ports.auth,
		ports.persistence,
		ALLOWED_YEARS,
	);
	const result = await service.signIn(VALID_SIGN_IN_BODY);

	assert.deepEqual(result, { ok: false, code: "authentication_failed" });
	assert.deepEqual(events, ["check-active-membership"]);
});
