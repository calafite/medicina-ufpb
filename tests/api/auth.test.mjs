// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * rejects attempts to mint applicant sessions for arbitrary people.
 * only a documented synthetic profile can receive the server-owned role.
 */
test("session accepts the last documented synthetic profile", testLastProfile);
test("session refuses an unlisted profile", testUnknownProfile);

/**
 * confirms the write boundary requires an exact same-origin header.
 * a missing origin is rejected before session or database access.
 */
test("session refuses a missing origin", testMissingOrigin);

/**
 * confirms json bodies are refused above the fixed request byte ceiling.
 * an oversized session request cannot create a browser cookie.
 */
test("session refuses oversized json", testOversizedJson);

/**
 * refuses applicant access to the veteran submission listing.
 * role authority comes from the persisted session, not request fields.
 */
test("applicant cannot read veteran submissions", testApplicantVeteranRead);

/**
 * creates a session for the last fixed synthetic profile in the allowlist.
 * the role and opaque identity remain server-owned.
 */
async function testLastProfile() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ kind: "applicant", profile: "demo-applicant-12" }),
	});
	assert.equal(response.status, 204);
	assert.ok(response.headers.get("set-cookie"));
}

/**
 * submits an arbitrary profile string and checks that no session is issued.
 * the request contains no names, contact details, or real identity fields.
 */
async function testUnknownProfile() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({
			kind: "applicant",
			profile: "unlisted-demo-profile",
		}),
	});
	assert.equal(response.status, 401);
	assert.equal(response.headers.get("set-cookie"), null);
}

/**
 * sends a session request without origin proof and expects a refusal.
 * a body cannot create a session across a missing browser origin boundary.
 */
async function testMissingOrigin() {
	const baseUrl = requireBaseUrl();
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ kind: "applicant", profile: "demo-applicant-01" }),
	});
	assert.equal(response.status, 403);
}

/**
 * sends more than the json byte budget and checks a bounded refusal.
 * the session route must stop before parsing or allocating an unbounded body.
 */
async function testOversizedJson() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({
			kind: "applicant",
			profile: "demo-applicant-01",
			extra: "x".repeat(17_000),
		}),
	});
	assert.equal(response.status, 413);
}

/**
 * uses an applicant cookie to request veteran-only list data.
 * the refusal body contains no records or identifiers from storage.
 */
async function testApplicantVeteranRead() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const session = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ kind: "applicant", profile: "demo-applicant-01" }),
	});
	assert.equal(session.status, 204);
	const cookie = session.headers.get("set-cookie");
	assert.ok(cookie);
	const response = await fetch(
		`${baseUrl}/api/veteran/submissions?year=2026&phase=counts`,
		{ headers: { cookie: cookie.split(";")[0] } },
	);
	assert.equal(response.status, 401);
	assert.deepEqual(await response.json(), { error: "request refused" });
}

/**
 * requires a caller-provided local server url without embedding a port fallback.
 * an absent test target fails immediately rather than contacting another service.
 */
function requireBaseUrl() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	return baseUrl;
}
