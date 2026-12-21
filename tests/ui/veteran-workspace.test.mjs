/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * authenticates a veteran fixture and reads its bounded synthetic submission list.
 * the temporary input is a test-only value, not an operator credential or secret.
 */
test("veteran entry clears secret and lists synthetic submissions", async function veteranEntryLoadsList() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	let sessionBody = null;
	let submissionsUrl = "";

	await page.route("**/api/demo/session", async function serveSession(route) {
		sessionBody = route.request().postDataJSON();
		await route.fulfill({ status: 204 });
	});
	await page.route(
		"**/api/veteran/submissions?**",
		async function serveSubmissions(route) {
			submissionsUrl = route.request().url();
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					submissions: [
						{
							profile: "demo-applicant-01",
							counts: [40, 42, 39, 41],
							scores: null,
							rank: 1,
							score: 162,
						},
					],
				}),
			});
		},
	);

	try {
		const response = await page.goto("http://127.0.0.1:3001/veteranos");
		assert.equal(response?.status(), 200, "the veteran workspace should load");
		await page
			.getByLabel("Senha de teste local")
			.fill("temporary-fixture-input");
		await page.getByRole("button", { name: "Entrar e carregar lista" }).click();
		await page.getByText("demo-applicant-01").waitFor();
		assert.deepEqual(sessionBody, {
			kind: "veteran",
			secret: "temporary-fixture-input",
		});
		assert.match(submissionsUrl, /year=2026&phase=counts/);
		assert.equal(
			await page.getByLabel("Senha de teste local").inputValue(),
			"",
		);
	} finally {
		await browser.close();
	}
});
