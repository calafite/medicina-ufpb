// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * confirms that score standing excludes applicants with counts only.
 * both phase records persist in mongodb but never share a comparison cohort.
 */
test("score standing excludes counts-only records", testScorePhaseIsolation);

/**
 * submits one score record and one counts record, then reads score standing.
 * the score cohort contains only the applicant with all five official scores.
 */
async function testScorePhaseIsolation() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const scoreCookie = await openSession(baseUrl, origin, "demo-applicant-02");
	const scoreResult = await submit(baseUrl, origin, scoreCookie, {
		year: 2026,
		phase: "scores",
		counts: [30, 30, 30, 30],
		scores: [80000, 80000, 80000, 80000, 100000],
	});
	assert.equal(scoreResult.status, 201);

	const countsCookie = await openSession(baseUrl, origin, "demo-applicant-03");
	const countsResult = await submit(baseUrl, origin, countsCookie, {
		year: 2026,
		phase: "counts",
		counts: [45, 45, 45, 45],
	});
	assert.equal(countsResult.status, 201);

	const response = await fetch(
		`${baseUrl}/api/applicant/standing?year=2026&phase=scores`,
		{ headers: { cookie: scoreCookie } },
	);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		year: 2026,
		phase: "scores",
		counts: [30, 30, 30, 30],
		scores: [80000, 80000, 80000, 80000, 100000],
		rank: 1,
		cohortSize: 1,
		score: 84000,
		demoSeatLine: 1,
		boundary: "clear",
		official: false,
		disclaimer:
			"fictional comparison only; not an admission result or prediction",
		estimate: null,
	});
}

test(
	"score leaderboard includes the fifth official score",
	testOfficialLeaderboard,
);
test("score phase refuses incomplete official scores", testIncompleteScores);
test(
	"counts without a supported calibration stay visible",
	testUnavailableEstimate,
);
test(
	"essay context can be unavailable without changing estimates",
	testMissingEssayContext,
);
test("tie crossing the seat line is inconclusive", testTieBoundary);

/**
 * preserves submitted counts when the synthetic fixture has no area bucket.
 * unavailable estimates have no score or rank and never claim a cohort position.
 */
async function testUnavailableEstimate() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	for (const profile of ["demo-applicant-01", "demo-applicant-03"]) {
		const cookie = await openSession(baseUrl, origin, profile);
		const submissionResponse = await submit(baseUrl, origin, cookie, {
			year: 2023,
			phase: "counts",
			counts: [20, 18, 22, 19],
		});
		assert.equal(submissionResponse.status, 201);
	}
	const cookie = await openSession(baseUrl, origin, "demo-applicant-03");
	const standingResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2023&phase=counts`,
		{ headers: { cookie } },
	);
	assert.equal(standingResponse.status, 200);
	assert.deepEqual(await standingResponse.json(), {
		year: 2023,
		phase: "counts",
		counts: [20, 18, 22, 19],
		rank: null,
		cohortSize: 0,
		score: null,
		demoSeatLine: 1,
		boundary: null,
		official: false,
		disclaimer:
			"fictional comparison only; not an admission result or prediction",
		estimate: null,
	});
}

/**
 * preserves objective estimates when the total-hit essay band is unsupported.
 * the estimate remains usable and its objective-only score still receives rank.
 */
async function testMissingEssayContext() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const cookie = await openSession(baseUrl, origin, "demo-applicant-01");
	const write = await submit(baseUrl, origin, cookie, {
		year: 2024,
		phase: "counts",
		counts: [45, 45, 45, 45],
	});
	assert.equal(write.status, 201);
	const response = await fetch(
		`${baseUrl}/api/applicant/standing?year=2024&phase=counts`,
		{ headers: { cookie } },
	);
	assert.equal(response.status, 200);
	const standing = await response.json();
	assert.equal(standing.score, 76250);
	assert.equal(standing.estimate.source, "synthetic");
	assert.equal(standing.estimate.areas.length, 4);
	assert.equal(standing.estimate.essayContext, null);
}

/**
 * submits tied count totals and checks the fictional boundary result.
 * competition rank is shared when a tie spans the configured seat count.
 */
async function testTieBoundary() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const applicantResults = [
		{ profile: "demo-applicant-01", counts: [30, 30, 30, 30] },
		{ profile: "demo-applicant-03", counts: [39, 39, 39, 39] },
	];
	for (const result of applicantResults) {
		const cookie = await openSession(baseUrl, origin, result.profile);
		const response = await submit(baseUrl, origin, cookie, {
			year: 2023,
			phase: "counts",
			counts: result.counts,
		});
		assert.equal(response.status, 201);
	}
	const cookie = await openSession(baseUrl, origin, "demo-applicant-01");
	const standingResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2023&phase=counts`,
		{ headers: { cookie } },
	);
	assert.equal(standingResponse.status, 200);
	const standing = await standingResponse.json();
	assert.equal(standing.rank, 1);
	assert.equal(standing.cohortSize, 2);
	assert.equal(standing.score, 70250);
	assert.equal(standing.boundary, "inconclusive");
	const otherCookie = await openSession(baseUrl, origin, "demo-applicant-03");
	const otherResponse = await fetch(
		`${baseUrl}/api/applicant/standing?year=2023&phase=counts`,
		{ headers: { cookie: otherCookie } },
	);
	const otherStanding = await otherResponse.json();
	assert.equal(otherStanding.score, standing.score);
	assert.notDeepEqual(
		otherStanding.estimate.essayContext,
		standing.estimate.essayContext,
	);
}

/**
 * includes the fifth supplied official score in the displayed average.
 * counts-only records remain outside the official phase cohort.
 */
async function testOfficialLeaderboard() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const officialCookie = await openSession(
		baseUrl,
		origin,
		"demo-applicant-02",
	);
	const officialWrite = await submit(baseUrl, origin, officialCookie, {
		year: 2026,
		phase: "scores",
		counts: [30, 30, 30, 30],
		scores: [80000, 80000, 80000, 80000, 100000],
	});
	assert.equal(officialWrite.status, 201);
	const countsCookie = await openSession(baseUrl, origin, "demo-applicant-03");
	const countsWrite = await submit(baseUrl, origin, countsCookie, {
		year: 2026,
		phase: "counts",
		counts: [45, 45, 45, 45],
	});
	assert.equal(countsWrite.status, 201);
	const response = await fetch(
		`${baseUrl}/api/applicant/leaderboard?year=2026&phase=scores`,
		{ headers: { cookie: officialCookie } },
	);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		rows: [{ rank: 1, score: 84000, isMine: true }],
		sampleSize: 1,
		page: 1,
		pageSize: 10,
	});
}

/**
 * checks that an incomplete score record is refused at the write boundary.
 * no standing is created by a rejected scores-stage submission.
 */
async function testIncompleteScores() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const cookie = await openSession(baseUrl, origin, "demo-applicant-01");
	const response = await submit(baseUrl, origin, cookie, {
		year: 2026,
		phase: "scores",
		counts: [30, 30, 30, 30],
	});
	assert.equal(response.status, 400);
}

/**
 * creates one fixed applicant test session and returns its cookie pair.
 * session role and synthetic profile are assigned by the server allowlist.
 */
async function openSession(baseUrl, origin, profile) {
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ kind: "applicant", profile }),
	});
	assert.equal(response.status, 204);
	const cookie = response.headers.get("set-cookie");
	assert.ok(cookie);
	return cookie.split(";")[0];
}

/**
 * writes a validated result through the authenticated applicant route.
 * body fields remain synthetic and cannot assign a principal or role.
 */
async function submit(baseUrl, origin, cookie, body) {
	return fetch(`${baseUrl}/api/applicant/submission`, {
		method: "PUT",
		headers: { "content-type": "application/json", cookie, origin },
		body: JSON.stringify(body),
	});
}
