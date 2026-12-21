/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * saves only the selected counts phase and shows the caller's standing.
 * browser requests use documented response fixtures and a synthetic cookie;
 * no real session or applicant record is created.
 */
test("candidate counts stay separate and show own standing", async function candidateCountsShowStanding() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	let savedSubmission = null;
	let standingUrl = "";
	let leaderboardUrl = "";

	await context.addCookies([
		{
			name: "demo_session",
			value: "fixture-only",
			domain: "127.0.0.1",
			path: "/",
			httpOnly: true,
			sameSite: "Strict",
		},
	]);
	await page.route(
		"**/api/applicant/submission",
		async function serveSubmission(route) {
			savedSubmission = route.request().postDataJSON();
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * serves the requested own standing and captures exact phase queries.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveStanding(route) {
			standingUrl = route.request().url();
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					counts: [42, 41, 40, 39],
					rank: 2,
					cohortSize: 4,
					score: 31750,
					demoSeatLine: 1,
					boundary: "clear",
					official: false,
					disclaimer:
						"fictional comparison only; not an admission result or prediction",
					estimate: {
						calibrationVersion: "demo-synthetic-v2",
						source: "synthetic",
						areas: [
							{ median: 32000, p10: 29000, p90: 36000 },
							{ median: 30500, p10: 27000, p90: 34000 },
							{ median: 33000, p10: 30000, p90: 38000 },
							{ median: 31500, p10: 28000, p90: 35500 },
						],
						essayContext: null,
					},
				}),
			});
		},
	);
	/**
	 * serves the bounded anonymous page for the selected phase.
	 * @param route the intercepted leaderboard request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/leaderboard?**",
		async function serveLeaderboard(route) {
			leaderboardUrl = route.request().url();
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					rows: [
						{ rank: 1, score: 33000, isMine: false },
						{ rank: 2, score: 31750, isMine: true },
						{ rank: 3, score: 31000, isMine: false },
						{ rank: 4, score: 30000, isMine: false },
					],
					sampleSize: 4,
					page: 1,
					pageSize: 10,
				}),
			});
		},
	);

	try {
		const response = await page.goto("http://127.0.0.1:3001/candidato");
		assert.equal(
			response?.status(),
			200,
			"the applicant workspace should load",
		);
		await page.getByLabel("Linguagens").fill("42");
		await page.getByLabel("Humanas").fill("41");
		await page.getByLabel("Natureza").fill("40");
		await page.getByLabel("Matemática").fill("39");
		await page
			.getByRole("button", { name: "Salvar acertos e ver posição" })
			.click();
		await page
			.getByRole("heading", { name: "Sua posição demonstrativa" })
			.waitFor();
		assert.deepEqual(savedSubmission, {
			year: 2026,
			phase: "counts",
			counts: [42, 41, 40, 39],
		});
		assert.match(standingUrl, /year=2026&phase=counts/);
		assert.match(leaderboardUrl, /year=2026&phase=counts&page=1/);
		assert.match(
			await page.locator("body").innerText(),
			/Posição 2 de 4 participantes/,
		);
		assert.match(
			await page.locator("body").innerText(),
			/não é resultado oficial/i,
		);
	} finally {
		await browser.close();
	}
});
