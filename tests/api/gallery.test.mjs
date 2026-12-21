// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";

/**
 * verifies that an attested veteran image is re-encoded before public display.
 * requests use only a generated fixture and an operator-provided local secret.
 */
test("veteran uploads a sanitized public image", testSanitizedUpload);

/**
 * uploads a synthetic image and checks the public record and decoded output.
 * storage contains only re-encoded bytes and a bounded accessible caption.
 */
async function testSanitizedUpload() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const secret = process.env.DEMO_VETERAN_SECRET;
	assert.ok(secret);
	const cookie = await openSession(baseUrl, origin, {
		kind: "veteran",
		secret,
	});
	const imageBytes = await sharp({
		create: { width: 3, height: 2, channels: 3, background: "#ef7733" },
	})
		.png()
		.toBuffer();
	const form = new FormData();
	form.append(
		"image",
		new Blob([imageBytes], { type: "image/png" }),
		"preview.png",
	);
	form.append("alt", "synthetic garden group");
	form.append("rightsConfirmed", "true");

	const uploadResponse = await fetch(`${baseUrl}/api/veteran/gallery`, {
		method: "POST",
		headers: { cookie, origin },
		body: form,
	});
	assert.equal(uploadResponse.status, 201);
	const created = await uploadResponse.json();
	assert.equal(typeof created.id, "string");

	const galleryResponse = await fetch(`${baseUrl}/api/gallery`);
	assert.equal(galleryResponse.status, 200);
	const entries = await galleryResponse.json();
	const published = entries.find((entry) => entry.id === created.id);
	assert.ok(published);
	assert.equal(published.alt, "synthetic garden group");
	assert.equal(published.mediaType, "image/webp");
	assert.equal("uploader" in published, false);
	const decoded = Buffer.from(published.data, "base64");
	const metadata = await sharp(decoded).metadata();
	assert.equal(metadata.format, "webp");
	assert.equal(metadata.exif, undefined);
}

test("upload rejects a declared image type mismatch", testTypeMismatch);

/**
 * refuses valid image bytes whose declared media type is false.
 * MIME agreement is required before re-encoded bytes become public.
 */
async function testTypeMismatch() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const secret = process.env.DEMO_VETERAN_SECRET;
	assert.ok(secret);
	const cookie = await openSession(baseUrl, origin, {
		kind: "veteran",
		secret,
	});
	const imageBytes = await sharp({
		create: { width: 2, height: 2, channels: 3, background: "#7733ef" },
	})
		.webp()
		.toBuffer();
	const form = new FormData();
	form.append(
		"image",
		new Blob([imageBytes], { type: "image/png" }),
		"mismatch.png",
	);
	form.append("alt", "mismatched synthetic image");
	form.append("rightsConfirmed", "true");
	const response = await fetch(`${baseUrl}/api/veteran/gallery`, {
		method: "POST",
		headers: { cookie, origin },
		body: form,
	});
	assert.equal(response.status, 415);
}

test("applicant cannot upload a gallery image", testApplicantUploadDenied);

/**
 * refuses an applicant session before parsing or storing an image.
 * only the server-owned veteran role can use the upload operation.
 */
async function testApplicantUploadDenied() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const cookie = await openSession(baseUrl, origin, {
		kind: "applicant",
		profile: "demo-applicant-01",
	});
	const form = new FormData();
	form.append(
		"image",
		new Blob(["not an image"], { type: "image/png" }),
		"fake.png",
	);
	form.append("alt", "private test payload");
	form.append("rightsConfirmed", "true");
	const response = await fetch(`${baseUrl}/api/veteran/gallery`, {
		method: "POST",
		headers: { cookie, origin },
		body: form,
	});
	assert.equal(response.status, 401);
}

test("upload requires rights confirmation", testMissingRights);

/**
 * rejects an otherwise valid image without the rights attestation.
 * refusal leaves the caption absent from the public gallery.
 */
async function testMissingRights() {
	const baseUrl = process.env.DEMO_BASE_URL;
	assert.ok(baseUrl);
	const origin = new URL(baseUrl).origin;
	const secret = process.env.DEMO_VETERAN_SECRET;
	assert.ok(secret);
	const cookie = await openSession(baseUrl, origin, {
		kind: "veteran",
		secret,
	});
	const form = new FormData();
	form.append(
		"image",
		new Blob([await fixtureImage()], { type: "image/png" }),
		"unattested.png",
	);
	form.append("alt", "unattested sample garden");
	const response = await fetch(`${baseUrl}/api/veteran/gallery`, {
		method: "POST",
		headers: { cookie, origin },
		body: form,
	});
	assert.equal(response.status, 400);
	const galleryResponse = await fetch(`${baseUrl}/api/gallery`);
	const entries = await galleryResponse.json();
	assert.equal(
		entries.some((entry) => entry.alt === "unattested sample garden"),
		false,
	);
}

/**
 * creates a small decodable PNG entirely in memory.
 * no external or personal image data is used by the fixture.
 */
async function fixtureImage() {
	return sharp({
		create: { width: 2, height: 2, channels: 3, background: "#339977" },
	})
		.png()
		.toBuffer();
}

/**
 * opens a fixed synthetic session and returns its cookie pair.
 * missing authorization or cookie data fails at the setup boundary.
 */
async function openSession(baseUrl, origin, body) {
	const response = await fetch(`${baseUrl}/api/demo/session`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify(body),
	});
	assert.equal(response.status, 204);
	const cookie = response.headers.get("set-cookie");
	assert.ok(cookie);
	return cookie.split(";")[0];
}
