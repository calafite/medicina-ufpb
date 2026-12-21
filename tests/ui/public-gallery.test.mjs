/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * shows a truthful empty state when the published gallery has no images.
 * the endpoint response is a controlled empty fixture, not a live api result.
 */
test("public gallery explains when no photos are published", async function galleryShowsEmptyState() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	let galleryRequests = 0;

	await page.route("**/api/gallery", async function serveEmptyGallery(route) {
		galleryRequests += 1;
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: "[]",
		});
	});

	try {
		const response = await page.goto("http://127.0.0.1:3001/ufpb");
		assert.equal(response?.status(), 200, "the public gallery should load");
		await page
			.getByRole("heading", { level: 1, name: "Espaço UFPB" })
			.waitFor();
		await page.getByText("Ainda não há imagens publicadas.").waitFor();
		assert.ok(
			galleryRequests >= 1,
			"the page should read published gallery data",
		);
	} finally {
		await browser.close();
	}
});
