// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * verifies durable applicant standing through the real local http boundary.
 * uses only documented synthetic profiles and a disposable mongodb database.
 */
test("submission persists and returns cohort rank", testApplicantStanding);

/**
 * stores synthetic counts and verifies the applicant's private standing.
 * a second request confirms the mongo record survives the original response.
 */
async function testApplicantStanding() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const sessionResponse = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ kind: "applicant", profile: "demo-applicant-01" }),
	});
	assert.equal(sessionResponse.status, 204);
	const cookie = sessionResponse.headers.get("set-cookie");
	assert.ok(cookie);

	const submissionResponse = await fetch(
		`${baseUrl}/api/applicant/submission`,
		{
			method: "PUT",
			headers: {
				"content-type": "application/json",
				cookie: cookie.split(";")[0],
				origin,
			},
			body: JSON.stringify({
				year: 2024,
				phase: "counts",
				counts: [35, 34, 33, 32],
			}),
		},
	);
	assert.equal(submissionResponse.status, 201);

	const standingResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2024&phase=counts`,
		{ headers: { cookie: cookie.split(";")[0] } },
	);
	assert.equal(standingResponse.status, 200);
	const standing = await standingResponse.json();
	assert.deepEqual(standing, {
		year: 2024,
		phase: "counts",
		counts: [35, 34, 33, 32],
		rank: 1,
		cohortSize: 1,
		score: 70250,
		demoSeatLine: 1,
		boundary: "clear",
		official: false,
		disclaimer:
			"fictional comparison only; not an admission result or prediction",
		estimate: {
			calibrationVersion: "demo-synthetic-v2",
			source: "synthetic",
			areas: [
				{ median: 65000, p10: 60000, p90: 71000 },
				{ median: 68000, p10: 63000, p90: 73000 },
				{ median: 72000, p10: 66000, p90: 78000 },
				{ median: 76000, p10: 69000, p90: 82000 },
			],
			essayContext: { median: 67000, p10: 61000, p90: 74000 },
		},
	});

	const reloaded = await fetch(
		`${baseUrl}/api/applicant/standing?year=2024&phase=counts`,
		{ headers: { cookie: cookie.split(";")[0] } },
	);
	assert.equal(reloaded.status, 200);
	assert.deepEqual(await reloaded.json(), standing);
}
