/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * submits realistic official points and rejects essay values beyond one thousand.
 * the page uses mocked api responses so only one local app server is needed.
 */
test("official score fields accept points and enforce the essay ceiling", async function officialScoreFieldsUsePointScale() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	let savedSubmission = null;
	let submissionRequests = 0;
	let countStandingReads = 0;
	const pageErrors = [];

	/**
	 * records browser runtime failures that prevent the form from responding.
	 * @param error the page error reported by Chromium
	 * @returns nothing
	 */
	function collectPageError(error) {
		pageErrors.push(error.message);
	}
	page.on("pageerror", collectPageError);

	/**
	 * records the saved submission and phase-standing read requests.
	 * @param request the browser request being observed
	 * @returns nothing
	 */
	function observeRequest(request) {
		const requestUrl = new URL(request.url());
		if (requestUrl.pathname === "/api/applicant/submission") {
			submissionRequests += 1;
			savedSubmission = request.postDataJSON();
		}
		if (
			requestUrl.pathname === "/api/applicant/standing" &&
			requestUrl.searchParams.get("phase") === "counts"
		) {
			countStandingReads += 1;
		}
	}
	page.on("request", observeRequest);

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
	 * captures the exact scores-phase submission without making a database write.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/submission",
		async function serveSubmission(route) {
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * returns an official standing with null objective counts.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveStanding(route) {
			const requestUrl = new URL(route.request().url());
			if (requestUrl.searchParams.get("phase") === "counts") {
				await route.fulfill({ status: 404 });
				return;
			}
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "scores",
					counts: null,
					scores: [120000, 78025, 71500, 76250, 100000],
					rank: 1,
					cohortSize: 1,
					score: 89055,
					demoSeatLine: 1,
					boundary: "clear",
					official: false,
					disclaimer:
						"fictional comparison only; not an admission result or prediction",
					estimate: null,
				}),
			});
		},
	);
	/**
	 * returns one anonymous official leaderboard row.
	 * @param route the intercepted leaderboard request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/leaderboard?**",
		async function serveLeaderboard(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					rows: [{ rank: 1, score: 89055, isMine: true }],
					sampleSize: 1,
					page: 1,
					pageSize: 10,
				}),
			});
		},
	);

	try {
		const response = await page.goto(`${baseUrl}/candidato`, {
			timeout: 20000,
			waitUntil: "networkidle",
		});
		assert.equal(response?.status(), 200);
		await page
			.getByRole("heading", { level: 1, name: "Meus resultados do ENEM" })
			.waitFor();
		await page.locator('input[name="phase"][value="scores"]').click();
		const selectedPhase = await page
			.locator('input[name="phase"]:checked')
			.getAttribute("value");
		const renderedScoreFields = await page
			.locator(".score-fields .score-field input")
			.count();
		assert.equal(
			renderedScoreFields,
			5,
			`selected phase: ${selectedPhase}; page errors: ${pageErrors.join(" | ")}; body: ${await page.locator("body").innerText()}`,
		);
		await page.getByLabel("Linguagens").fill("1200.00");
		await page.getByLabel("Humanas").fill("780.25");
		await page.getByLabel("Natureza").fill("715.00");
		await page.getByLabel("Matemática").fill("762.50");
		await page.locator("#score-4").fill("1000.00");
		await page
			.getByRole("button", { name: "Salvar notas oficiais e ver posição" })
			.click();
		await page
			.getByRole("heading", { name: "Sua posição demonstrativa" })
			.waitFor();
		assert.deepEqual(savedSubmission, {
			year: 2026,
			phase: "scores",
			scores: [120000, 78025, 71500, 76250, 100000],
		});
		assert.equal(submissionRequests, 1);
		assert.equal(countStandingReads, 0);

		await page.locator("#score-4").fill("1000.01");
		assert.equal(
			await page.locator("#score-4").evaluate((input) => input.checkValidity()),
			false,
		);
		await page
			.getByRole("button", { name: "Salvar notas oficiais e ver posição" })
			.click();
		assert.equal(submissionRequests, 1);
		assert.equal(countStandingReads, 0);
	} finally {
		await browser.close();
	}
});
