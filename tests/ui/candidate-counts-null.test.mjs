/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * rejects null objective counts on a count-phase standing response.
 * the submitted count tuple and response are local controlled fixtures.
 */
test("count standing rejects null counts", async function countStandingRejectsNullCounts() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	let savedSubmission = null;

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
	 * accepts only the exact count-phase write for this fixture.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/submission",
		async function serveSubmission(route) {
			savedSubmission = route.request().postDataJSON();
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * returns an otherwise eligible count standing with null objective counts.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveInvalidStanding(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					counts: null,
					rank: 1,
					cohortSize: 1,
					score: 87000,
					demoSeatLine: 1,
					boundary: "clear",
					official: false,
					estimate: {
						calibrationVersion: "demo-synthetic-v2",
						source: "synthetic",
						areas: [
							{ median: 87000, p10: 82000, p90: 92000 },
							{ median: 86000, p10: 81000, p90: 91000 },
							{ median: 88000, p10: 83000, p90: 93000 },
							{ median: 87000, p10: 82000, p90: 92000 },
						],
						essayContext: null,
					},
				}),
			});
		},
	);

	try {
		const response = await page.goto("http://127.0.0.1:3001/candidato", {
			timeout: 20000,
			waitUntil: "networkidle",
		});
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
		await page.waitForFunction(
			/**
			 * observes either a rendered rank or the expected validation error.
			 * @returns whether standing validation has a visible outcome
			 */
			function hasStandingOutcome() {
				return Boolean(
					document.querySelector("#standing-title") ||
						document
							.querySelector('[role="alert"]')
							?.textContent?.includes(
								"Não foi possível salvar ou consultar sua posição",
							),
				);
			},
		);
		assert.deepEqual(savedSubmission, {
			year: 2026,
			phase: "counts",
			counts: [42, 41, 40, 39],
		});
		assert.equal(
			await page
				.getByRole("heading", { name: "Sua posição demonstrativa" })
				.count(),
			0,
			"a count rank without count values must not be rendered",
		);
	} finally {
		await browser.close();
	}
});
