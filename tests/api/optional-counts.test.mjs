// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * stores official scores for a new applicant who has no objective counts.
 * mongo-backed applicant and veteran reads must both project missing counts as null.
 */
test(
	"fresh official scores persist without objective counts",
	testFreshOfficial,
);

/**
 * rejects counts-phase submissions with missing objective counts.
 * counts remain required for this phase even when scores may omit them.
 */
test("counts phase still requires objective counts", testMissingCounts);

/**
 * retains legacy objective counts when an applicant submits official scores.
 * the scores phase remains compatible with older valid request payloads.
 */
test("official scores preserve legacy objective counts", testLegacyOfficial);

/**
 * submits five official scores without counts and verifies durable projections.
 * the fifth score is retained while absent counts remain null in both read paths.
 */
async function testFreshOfficial() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const applicantCookie = await createSession(baseUrl, origin, {
		kind: "applicant",
		profile: "demo-applicant-12",
	});
	const scores = [70000, 71000, 72000, 73000, 90000];
	const writeResponse = await submit(baseUrl, origin, applicantCookie, {
		year: 2025,
		phase: "scores",
		scores,
	});
	assert.equal(writeResponse.status, 201);

	const standingResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2025&phase=scores`,
		{ headers: { cookie: applicantCookie } },
	);
	assert.equal(standingResponse.status, 200);
	assert.deepEqual(await standingResponse.json(), {
		year: 2025,
		phase: "scores",
		counts: null,
		scores,
		rank: 1,
		cohortSize: 1,
		score: 75200,
		demoSeatLine: 1,
		boundary: "clear",
		official: false,
		disclaimer:
			"fictional comparison only; not an admission result or prediction",
		estimate: null,
	});

	const veteranCookie = await createSession(baseUrl, origin, {
		kind: "veteran",
		secret: requireVeteranSecret(),
	});
	const listResponse = await fetch(
		`${baseUrl}/api/veteran/submissions?year=2025&phase=scores`,
		{ headers: { cookie: veteranCookie } },
	);
	assert.equal(listResponse.status, 200);
	assert.deepEqual(await listResponse.json(), {
		year: 2025,
		phase: "scores",
		submissions: [
			{
				profile: "demo-applicant-12",
				counts: null,
				scores,
				rank: 1,
				score: 376000,
			},
		],
	});
}

/**
 * rejects a counts-phase request that does not provide four values.
 * the API response confirms the counts contract remains phase-specific.
 */
async function testMissingCounts() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const cookie = await createSession(baseUrl, origin, {
		kind: "applicant",
		profile: "demo-applicant-10",
	});
	const response = await submit(baseUrl, origin, cookie, {
		year: 2026,
		phase: "counts",
	});
	assert.equal(response.status, 400);
}

/**
 * submits an official-score record with the former count tuple still present.
 * the legacy payload remains valid and its stored counts are preserved.
 */
async function testLegacyOfficial() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const cookie = await createSession(baseUrl, origin, {
		kind: "applicant",
		profile: "demo-applicant-11",
	});
	const counts = [20, 21, 22, 23];
	const scores = [70000, 71000, 72000, 73000, 90000];
	const response = await submit(baseUrl, origin, cookie, {
		year: 2024,
		phase: "scores",
		counts,
		scores,
	});
	assert.equal(response.status, 201);
	const standingResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2024&phase=scores`,
		{ headers: { cookie } },
	);
	assert.equal(standingResponse.status, 200);
	const standing = await standingResponse.json();
	assert.deepEqual(standing.counts, counts);
	assert.deepEqual(standing.scores, scores);
}

/**
 * creates a same-origin session for a fixed synthetic principal.
 * no identity or role can be added beyond the documented session body.
 */
async function createSession(baseUrl, origin, body) {
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify(body),
	});
	assert.equal(response.status, 204);
	const cookie = response.headers.get("set-cookie");
	assert.ok(cookie);
	return cookie.split(";")[0];
}

/**
 * writes one result through the authenticated applicant boundary.
 * persistence is verified through later authenticated HTTP reads.
 */
async function submit(baseUrl, origin, cookie, body) {
	return fetch(`${baseUrl}/api/applicant/submission`, {
		method: "PUT",
		headers: { "content-type": "application/json", cookie, origin },
		body: JSON.stringify(body),
	});
}

/**
 * requires an explicitly configured local HTTP target.
 * a missing target fails rather than contacting an implicit service.
 */
function requireBaseUrl() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	return baseUrl;
}

/**
 * requires the operator-provided veteran test secret from the environment.
 * it is passed only to the local session request and never logged.
 */
function requireVeteranSecret() {
	const secret = process.env.DEMO_VETERAN_SECRET;
	assert.ok(secret);
	return secret;
}
