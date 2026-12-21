/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

import type { Binary, Document, ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCollection } from "@/lib/server/database";
import { demoEnabled, failure } from "@/lib/server/http";

export const runtime = "nodejs";

type GalleryRecord = Document & {
	_id: ObjectId;
	alt: string;
	mediaType: "image/webp";
	image: Binary;
	createdAt: Date;
};

/**
 * returns a bounded list of sanitized public images and accessible captions.
 * storage metadata and uploader identity are omitted from every response.
 */
export async function GET(): Promise<NextResponse> {
	if (!demoEnabled()) return failure(404);
	try {
		const records = await getCollection<GalleryRecord>("demo_gallery");
		const entries = await records
			.find({}, { projection: { alt: 1, mediaType: 1, image: 1 } })
			.sort({ _id: -1 })
			.limit(25)
			.toArray();
		return NextResponse.json(entries.map(serialize));
	} catch {
		return failure(500);
	}
}

/**
 * serializes only the public gallery fields and bounded image payload.
 * binary data is base64 encoded for direct frontend rendering.
 */
function serialize(record: GalleryRecord): {
	id: string;
	alt: string;
	mediaType: string;
	data: string;
} {
	return {
		id: record._id.toHexString(),
		alt: record.alt,
		mediaType: record.mediaType,
		data: Buffer.from(
			record.image.buffer.subarray(0, record.image.position),
		).toString("base64"),
	};
}
