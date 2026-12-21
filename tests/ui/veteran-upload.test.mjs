/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * blocks a photo upload until consent is checked and alt text is supplied.
 * the browser fixture captures only the expected multipart field names and values.
 */
test("veteran upload requires rights and accessible alt text", async function veteranUploadNeedsAttestation() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	let uploadAttempts = 0;
	let uploadBody = "";

	await page.route("**/api/demo/session", async function serveSession(route) {
		await route.fulfill({ status: 204 });
	});
	await page.route(
		"**/api/veteran/submissions?**",
		async function serveSubmissions(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({ year: 2026, phase: "counts", submissions: [] }),
			});
		},
	);
	await page.route("**/api/veteran/gallery", async function serveUpload(route) {
		uploadAttempts += 1;
		uploadBody = route.request().postDataBuffer()?.toString("utf8") ?? "";
		await route.fulfill({ status: 201 });
	});

	try {
		await page.goto("http://127.0.0.1:3001/veteranos");
		await page
			.getByLabel("Senha de teste local")
			.fill("temporary-fixture-input");
		await page.getByRole("button", { name: "Entrar e carregar lista" }).click();
		await page
			.getByRole("heading", { name: "Resultados sintéticos" })
			.waitFor();
		await page.getByLabel("Imagem JPEG, PNG ou WebP").setInputFiles({
			name: "fixture.png",
			mimeType: "image/png",
			buffer: Buffer.from("fixture image bytes"),
		});
		await page
			.getByLabel("Descrição da imagem")
			.fill("Imagem de teste sem conteúdo real.");
		await page
			.getByRole("button", { name: "Enviar imagem para publicação" })
			.click();
		assert.equal(uploadAttempts, 0, "unattested uploads must not be sent");
		assert.equal(
			await page
				.getByLabel(
					"Confirmo que tenho autorização para compartilhar esta imagem.",
				)
				.isChecked(),
			false,
		);

		await page
			.getByLabel(
				"Confirmo que tenho autorização para compartilhar esta imagem.",
			)
			.check();
		await page
			.getByRole("button", { name: "Enviar imagem para publicação" })
			.click();
		await page
			.getByRole("status")
			.getByText("Imagem enviada para publicação na prévia local.")
			.waitFor();
		assert.equal(uploadAttempts, 1);
		assert.match(uploadBody, /name="image"/);
		assert.match(uploadBody, /name="alt"/);
		assert.match(uploadBody, /Imagem de teste sem conteúdo real\./);
		assert.match(uploadBody, /name="rightsConfirmed"[\s\S]*?true/);
	} finally {
		await browser.close();
	}
});
