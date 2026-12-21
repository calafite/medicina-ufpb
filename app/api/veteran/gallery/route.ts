/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

import type { Document } from "mongodb";
import { type NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getCollection } from "@/lib/server/database";
import { authorize, demoEnabled, failure, sameOrigin } from "@/lib/server/http";

export const runtime = "nodejs";

type GalleryRecord = Document & {
	alt: string;
	mediaType: "image/webp";
	image: Buffer;
	createdAt: Date;
};

type ImageResult =
	| { ok: true; bytes: Buffer }
	| { ok: false; status: 400 | 415 };

const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const MAX_PIXELS = 3_000_000;

/**
 * validates, re-encodes, and stores one rights-attested gallery image.
 * only sanitized image bytes and bounded alt text persist; uploader identity is discarded.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	if (!sameOrigin(request)) return failure(403);
	try {
		const session = await authorize(request, "veteran");
		if (!session) return failure(401);
		const contentType = request.headers.get("content-type") ?? "";
		if (!contentType.toLowerCase().startsWith("multipart/form-data; boundary="))
			return failure(415);
		const bodyBytes = await boundedBody(request);
		if (!bodyBytes) return failure(413);
		let form: FormData;
		try {
			form = await new Response(Buffer.from(bodyBytes), {
				headers: { "content-type": contentType },
			}).formData();
		} catch {
			return failure(400);
		}
		if (!exactFields(form)) return failure(400);
		const image = form.get("image");
		const alt = form.get("alt");
		if (
			!(image instanceof File) ||
			typeof alt !== "string" ||
			form.get("rightsConfirmed") !== "true"
		)
			return failure(400);
		if (
			image.size === 0 ||
			image.size > MAX_REQUEST_BYTES ||
			!allowedType(image.type)
		)
			return failure(415);
		const altText = alt.trim();
		if (altText.length < 5 || altText.length > 180 || containsControl(altText))
			return failure(400);
		const imageResult = await reencode(
			Buffer.from(await image.arrayBuffer()),
			image.type,
		);
		if (!imageResult.ok) return failure(imageResult.status);
		const records = await getCollection<GalleryRecord>("demo_gallery");
		const result = await records.insertOne({
			alt: altText,
			mediaType: "image/webp",
			image: imageResult.bytes,
			createdAt: new Date(),
		});
		return NextResponse.json(
			{ id: result.insertedId.toHexString() },
			{ status: 201 },
		);
	} catch {
		return failure(500);
	}
}

/**
 * rejects duplicate and unexpected multipart fields.
 * only one image, one alt string, and one explicit rights attestation are allowed.
 */
function exactFields(form: FormData): boolean {
	const names = [...form.keys()];
	return (
		names.length === 3 &&
		names.filter((name) => name === "image").length === 1 &&
		names.filter((name) => name === "alt").length === 1 &&
		names.filter((name) => name === "rightsConfirmed").length === 1
	);
}

/**
 * rejects control characters that can distort captions in downstream displays.
 * unicode code points are inspected without rewriting user-visible alt text.
 */
function containsControl(value: string): boolean {
	for (const character of value) {
		const codePoint = character.codePointAt(0);
		if (codePoint !== undefined && (codePoint < 32 || codePoint === 127))
			return true;
	}
	return false;
}

/**
 * accepts only supported single-frame image media types.
 * declared MIME values are checked before the decoder validates actual bytes.
 */
function allowedType(mediaType: string): boolean {
	return (
		mediaType === "image/jpeg" ||
		mediaType === "image/png" ||
		mediaType === "image/webp"
	);
}

/**
 * confirms the decoded format matches the browser-declared MIME type.
 * unsupported or mislabeled image bytes cannot enter the public gallery.
 */
function matchesType(format: string | undefined, mediaType: string): boolean {
	return (
		(format === "jpeg" && mediaType === "image/jpeg") ||
		(format === "png" && mediaType === "image/png") ||
		(format === "webp" && mediaType === "image/webp")
	);
}

/**
 * decodes within a strict pixel ceiling and emits metadata-free webp bytes.
 * invalid, animated, oversized, or corrupt images produce no stored record.
 */
async function reencode(
	input: Buffer,
	declaredType: string,
): Promise<ImageResult> {
	try {
		const decoder = sharp(input, {
			limitInputPixels: MAX_PIXELS,
			failOn: "error",
			animated: false,
		});
		const metadata = await decoder.metadata();
		if (!matchesType(metadata.format, declaredType))
			return { ok: false, status: 415 };
		if (
			!metadata.width ||
			!metadata.height ||
			metadata.width * metadata.height > MAX_PIXELS
		)
			return { ok: false, status: 400 };
		if (metadata.pages && metadata.pages > 1) return { ok: false, status: 400 };
		const bytes = await sharp(input, {
			limitInputPixels: MAX_PIXELS,
			failOn: "error",
		})
			.rotate()
			.resize({
				width: 1600,
				height: 1600,
				fit: "inside",
				withoutEnlargement: true,
			})
			.webp({ quality: 82, effort: 4 })
			.toBuffer();
		if (bytes.byteLength > MAX_REQUEST_BYTES) return { ok: false, status: 400 };
		return { ok: true, bytes };
	} catch {
		return { ok: false, status: 400 };
	}
}

/**
 * reads a request body only while it remains under the configured byte ceiling.
 * declared and observed lengths are checked; oversized streams are cancelled.
 */
async function boundedBody(
	request: NextRequest,
): Promise<Uint8Array | undefined> {
	const declared = Number(request.headers.get("content-length") ?? "0");
	if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES)
		return undefined;
	const reader = request.body?.getReader();
	if (!reader) return undefined;
	const parts: Uint8Array[] = [];
	let total = 0;
	while (true) {
		const result = await reader.read();
		if (result.done) break;
		total += result.value.byteLength;
		if (total > MAX_REQUEST_BYTES) {
			await reader.cancel();
			return undefined;
		}
		parts.push(result.value);
	}
	const body = new Uint8Array(total);
	let offset = 0;
	for (const part of parts) {
		body.set(part, offset);
		offset += part.byteLength;
	}
	return body;
}
