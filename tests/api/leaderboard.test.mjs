// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * refuses leaderboard rows when no applicant session exists.
 * missing authority cannot reveal cohort size or any row data.
 */
test("leaderboard requires an applicant session", testUnauthenticated);

/**
 * ranks a complete cohort before taking bounded pages.
 * a tie split at the page boundary retains its shared rank without identities.
 */
test("leaderboard preserves a tie across pages", testTieAcrossPages);

/**
 * rejects invalid page values before reading cohort rows.
 * positive integer pages are bounded by the documented safety ceiling.
 */
test("leaderboard rejects invalid pages", testInvalidPages);
test("leaderboard requires year and phase", testMissingScope);

/**
 * requests leaderboard data without a cookie and checks the safe refusal.
 * the response cannot include cohort metadata or records.
 */
async function testUnauthenticated() {
	const baseUrl = requireBaseUrl();
	const response = await fetch(
		`${baseUrl}/api/applicant/leaderboard?year=2022&phase=counts&page=1`,
	);
	assert.equal(response.status, 401);
	assert.deepEqual(await response.json(), { error: "request refused" });
}

/**
 * writes twelve synthetic records and reads both leaderboard pages.
 * tied rows straddling the page boundary share a full-cohort competition rank.
 */
async function testTieAcrossPages() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const applicants = Array.from({ length: 12 }, (_, index) => {
		const profile = `demo-applicant-${String(index + 1).padStart(2, "0")}`;
		const counts =
			index < 9
				? [40, 40, 40, 40]
				: index === 9
					? [30, 30, 30, 30]
					: index === 10
						? [39, 39, 39, 39]
						: [25, 25, 25, 25];
		return { profile, counts };
	});
	for (const applicant of applicants) {
		const cookie = await openSession(baseUrl, origin, applicant.profile);
		const response = await fetch(`${baseUrl}/api/applicant/submission`, {
			method: "PUT",
			headers: { "content-type": "application/json", cookie, origin },
			body: JSON.stringify({
				year: 2022,
				phase: "counts",
				counts: applicant.counts,
			}),
		});
		assert.equal(response.status, 201);
	}
	const cookie = await openSession(baseUrl, origin, "demo-applicant-11");
	const first = await readPage(baseUrl, cookie, 1);
	const second = await readPage(baseUrl, cookie, 2);
	assert.deepEqual(first, {
		rows: [
			...Array.from({ length: 9 }, () => ({
				rank: 1,
				score: 76250,
				isMine: false,
			})),
			{ rank: 10, score: 70250, isMine: false },
		],
		sampleSize: 12,
		page: 1,
		pageSize: 10,
	});
	assert.deepEqual(second, {
		rows: [
			{ rank: 10, score: 70250, isMine: true },
			{ rank: 12, score: 67000, isMine: false },
		],
		sampleSize: 12,
		page: 2,
		pageSize: 10,
	});
	for (const row of [...first.rows, ...second.rows])
		assert.deepEqual(Object.keys(row).sort(), ["isMine", "rank", "score"]);
	assert.equal(
		JSON.stringify({ first, second }).includes("demo-applicant-"),
		false,
	);
}

/**
 * confirms every malformed and excessive page is refused.
 * each response contains no partial or silently truncated leaderboard.
 */
async function testInvalidPages() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const cookie = await openSession(baseUrl, origin, "demo-applicant-01");
	for (const page of ["0", "-1", "1.5", "101"]) {
		const response = await fetch(
			`${baseUrl}/api/applicant/leaderboard?year=2022&phase=counts&page=${page}`,
			{ headers: { cookie } },
		);
		assert.equal(response.status, 400);
	}
}

/**
 * rejects either missing cohort dimension before querying submission rows.
 * a leaderboard can never silently broaden to an unscoped result set.
 */
async function testMissingScope() {
	const baseUrl = requireBaseUrl();
	const origin = new URL(baseUrl).origin;
	const cookie = await openSession(baseUrl, origin, "demo-applicant-01");
	for (const query of ["phase=counts&page=1", "year=2022&page=1"]) {
		const response = await fetch(
			`${baseUrl}/api/applicant/leaderboard?${query}`,
			{ headers: { cookie } },
		);
		assert.equal(response.status, 400);
	}
}

/**
 * creates a same-origin session for one fixed synthetic applicant.
 * only the returned opaque cookie is used to authenticate test requests.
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
 * reads one page for a session under a fixed year and phase.
 * transport errors remain visible as test failures instead of empty rows.
 */
async function readPage(baseUrl, cookie, page) {
	const pageQuery = page === 1 ? "" : `&page=${page}`;
	const response = await fetch(
		`${baseUrl}/api/applicant/leaderboard?year=2022&phase=counts${pageQuery}`,
		{ headers: { cookie } },
	);
	assert.equal(response.status, 200);
	return response.json();
}

/**
 * requires a local HTTP endpoint without a hidden host or port default.
 * an absent target fails before any external request is attempted.
 */
function requireBaseUrl() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	return baseUrl;
}
