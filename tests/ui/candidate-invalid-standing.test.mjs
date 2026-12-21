/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * rejects an estimated rank when the source has no supported estimate.
 * a counts response without calibration may preserve counts but cannot rank.
 */
test("counts reject a rank without an estimate", async function rejectsRankWithoutEstimate() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);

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
	 * acknowledges a valid synthetic count write before the standing check.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	async function saveSubmission(route) {
		await route.fulfill({ status: 201 });
	}

	/**
	 * returns an inconsistent rank with no supported count estimate.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	async function serveInconsistentStanding(route) {
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({
				year: 2026,
				phase: "counts",
				counts: [44, 38, 42, 39],
				rank: 1,
				cohortSize: 1,
				score: 90000,
				demoSeatLine: 1,
				boundary: "clear",
				official: false,
				estimate: null,
			}),
		});
	}

	await page.route("**/api/applicant/submission", saveSubmission);
	await page.route("**/api/applicant/standing?**", serveInconsistentStanding);

	try {
		const response = await page.goto("http://127.0.0.1:3001/candidato", {
			timeout: 20000,
			waitUntil: "load",
		});
		assert.equal(response?.status(), 200, "the candidate page should load");
		await page.getByLabel("Notas oficiais informadas").check();
		await page.getByLabel("Redação").waitFor();
		await page.getByLabel("Acertos por área").check();
		await page.getByLabel("Linguagens").waitFor();
		await page.getByLabel("Linguagens").fill("44");
		await page.getByLabel("Humanas").fill("38");
		await page.getByLabel("Natureza").fill("42");
		await page.getByLabel("Matemática").fill("39");
		await page
			.getByRole("button", { name: "Salvar acertos e ver posição" })
			.click();
		await page.waitForFunction(
			/**
			 * observes either the unsafe rank or the expected validation message.
			 * @returns whether the standing request has reached a visible outcome
			 */
			function hasStandingOutcome() {
				const bodyText = document.body.innerText;
				return (
					bodyText.includes("Sua posição demonstrativa") ||
					bodyText.includes("Não foi possível salvar ou consultar sua posição.")
				);
			},
		);
		assert.equal(
			await page
				.getByRole("heading", { name: "Sua posição demonstrativa" })
				.count(),
			0,
			"an unsupported count rank must not be rendered",
		);
	} finally {
		await browser.close();
	}
});
