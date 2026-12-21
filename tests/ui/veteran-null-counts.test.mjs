/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * keeps an official veteran row visible when its objective counts are null.
 * the list and session are controlled synthetic fixtures, never live records.
 */
test("veteran official row accepts missing counts", async function veteranOfficialRowAcceptsMissingCounts() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	page.setDefaultTimeout(5000);
	const requestedPhases = [];

	/**
	 * creates only the local synthetic veteran session.
	 * @param route the intercepted session request
	 * @returns nothing
	 */
	await page.route("**/api/demo/session", async function serveSession(route) {
		await route.fulfill({ status: 204 });
	});
	/**
	 * returns empty count data and an official row with unavailable counts.
	 * @param route the intercepted veteran list request
	 * @returns nothing
	 */
	await page.route(
		"**/api/veteran/submissions?**",
		async function serveSubmissions(route) {
			const requestUrl = new URL(route.request().url());
			const requestedPhase = requestUrl.searchParams.get("phase");
			requestedPhases.push(requestedPhase);
			const submissions =
				requestedPhase === "scores"
					? [
							{
								profile: "demo-applicant-01",
								counts: null,
								scores: [70000, 71000, 72000, 73000, 90000],
								rank: 1,
								score: 376000,
							},
						]
					: [];
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: requestedPhase,
					submissions,
				}),
			});
		},
	);

	try {
		const response = await page.goto("http://127.0.0.1:3001/veteranos", {
			timeout: 20000,
			waitUntil: "networkidle",
		});
		assert.equal(response?.status(), 200, "the veteran workspace should load");
		await page.getByLabel("Senha de teste local").fill("fixture-only");
		await page.getByRole("button", { name: "Entrar e carregar lista" }).click();
		await page
			.getByText("Sessão local iniciada; lista sintética carregada.")
			.waitFor();
		await page.locator('input[name="veteran-phase"][value="scores"]').check();
		await page.getByRole("button", { name: "Atualizar lista" }).click();
		await page.waitForFunction(
			/**
			 * waits for either a visible row or a surfaced request error.
			 * @returns whether the refresh has a rendered outcome
			 */
			function hasRefreshOutcome() {
				return Boolean(
					document.querySelector(".submission-list li") ||
						document
							.querySelector('[role="alert"]')
							?.textContent?.includes("Não foi possível atualizar a lista"),
				);
			},
		);
		assert.equal(
			await page.getByText("demo-applicant-01", { exact: true }).count(),
			1,
			"the official submission should remain visible",
		);
		assert.deepEqual(requestedPhases, ["counts", "scores"]);
		assert.match(
			await page.locator("body").innerText(),
			/Acertos por área não informados nesta etapa\./,
		);
	} finally {
		await browser.close();
	}
});
