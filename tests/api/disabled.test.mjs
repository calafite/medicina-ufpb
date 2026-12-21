// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * verifies that the local preview remains unavailable outside its allowed host.
 * run this file against a server with vercel detection enabled.
 */
test("vercel mode refuses synthetic sessions", testDisabledSession);
test("vercel mode refuses applicant writes", testDisabledWrite);
test(
	"vercel mode refuses applicant leaderboard reads",
	testDisabledLeaderboard,
);
test("vercel mode refuses gallery reads", testDisabledGalleryRead);

/**
 * confirms disabled mode cannot mint a browser session.
 * no cookie or database access is allowed on the public response.
 */
async function testDisabledSession() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ kind: "applicant", profile: "demo-applicant-01" }),
	});
	assert.equal(response.status, 404);
	assert.equal(response.headers.get("set-cookie"), null);
}

/**
 * confirms disabled mode refuses applicant data writes before session lookup.
 * no MongoDB settings are required for the refusal path.
 */
async function testDisabledWrite() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const response = await fetch(`${baseUrl}/api/applicant/submission`, {
		method: "PUT",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify({ year: 2026, phase: "counts", counts: [1, 2, 3, 4] }),
	});
	assert.equal(response.status, 404);
}

/**
 * confirms the applicant leaderboard is unavailable on the disallowed host.
 * no session, database settings, or cohort rows are required for this refusal.
 */
async function testDisabledLeaderboard() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const response = await fetch(
		`${baseUrl}/api/applicant/leaderboard?year=2026&phase=counts&page=1`,
	);
	assert.equal(response.status, 404);
}

/**
 * confirms the public image listing is hidden while demo mode is disabled.
 * no route may expose or create preview records on the disallowed host.
 */
async function testDisabledGalleryRead() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const response = await fetch(`${baseUrl}/api/gallery`);
	assert.equal(response.status, 404);
}
