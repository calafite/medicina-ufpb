// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * checks that a verified veteran receives a minimized synthetic submission list.
 * setup and reads use real http requests and the disposable mongodb database.
 */
test("veteran sees synthetic submissions", testVeteranList);

/**
 * creates synthetic data, authenticates a veteran, and checks the list envelope.
 * only fixed demo profiles and non-identifying result fields are used.
 */
async function testVeteranList() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const applicantCookie = await openSession(baseUrl, origin, {
		kind: "applicant",
		profile: "demo-applicant-01",
	});
	const submissionResponse = await fetch(
		`${baseUrl}/api/applicant/submission`,
		{
			method: "PUT",
			headers: {
				"content-type": "application/json",
				cookie: applicantCookie,
				origin,
			},
			body: JSON.stringify({
				year: 2025,
				phase: "counts",
				counts: [40, 38, 42, 39],
			}),
		},
	);
	assert.equal(submissionResponse.status, 201);

	const secret = process.env.DEMO_VETERAN_SECRET;
	assert.ok(secret);
	const veteranCookie = await openSession(baseUrl, origin, {
		kind: "veteran",
		secret,
	});
	const listResponse = await fetch(
		`${baseUrl}/api/veteran/submissions?year=2025&phase=counts`,
		{ headers: { cookie: veteranCookie } },
	);
	assert.equal(listResponse.status, 200);
	assert.deepEqual(await listResponse.json(), {
		year: 2025,
		phase: "counts",
		submissions: [
			{
				profile: "demo-applicant-01",
				counts: [40, 38, 42, 39],
				scores: null,
				rank: 1,
				score: 159,
			},
		],
	});
}

/**
 * opens an allowlisted local session and returns its cookie pair.
 * any refusal or missing cookie fails the test at the session boundary.
 */
async function openSession(baseUrl, origin, body) {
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
