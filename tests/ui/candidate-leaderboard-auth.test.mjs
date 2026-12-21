/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * keeps the own standing while hiding board rows after a session denial.
 * the failure state offers a safe recovery without replaying the write.
 */
test("private leaderboard session error hides all rows", async function privateBoardShowsSessionError() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	let leaderboardRequest = "";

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
	/**
	 * acknowledges the synthetic count submission.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/submission",
		async function saveCounts(route) {
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * returns the caller's own supported count standing.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveStanding(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					counts: [40, 38, 42, 39],
					rank: 1,
					cohortSize: 1,
					score: 97500,
					demoSeatLine: 1,
					boundary: "clear",
					official: false,
					estimate: {
						calibrationVersion: "demo-synthetic-v2",
						source: "synthetic",
						areas: [
							{ median: 95000, p10: 90000, p90: 97000 },
							{ median: 93000, p10: 89000, p90: 96000 },
							{ median: 92000, p10: 87000, p90: 95000 },
							{ median: 94000, p10: 90000, p90: 98000 },
						],
						essayContext: null,
					},
				}),
			});
		},
	);
	/**
	 * returns the private-route denial without exposing any board records.
	 * @param route the intercepted leaderboard request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/leaderboard?**",
		async function denyBoard(route) {
			leaderboardRequest = route.request().url();
			await route.fulfill({ status: 401 });
		},
	);

	try {
		await page.goto("http://127.0.0.1:3001/candidato", {
			timeout: 20000,
			waitUntil: "networkidle",
		});
		await page.getByLabel("Linguagens").fill("40");
		await page.getByLabel("Humanas").fill("38");
		await page.getByLabel("Natureza").fill("42");
		await page.getByLabel("Matemática").fill("39");
		await page
			.getByRole("button", { name: "Salvar acertos e ver posição" })
			.click();
		await page.getByText("Posição 1 de 1 participantes").waitFor();
		await page
			.getByRole("alert")
			.getByText(
				/perfil de demonstração válido para consultar esta lista privada/,
			)
			.waitFor();
		assert.match(leaderboardRequest, /year=2026&phase=counts&page=1/);
		assert.equal(await page.locator(".leaderboard-table tbody tr").count(), 0);
	} finally {
		await browser.close();
	}
});
