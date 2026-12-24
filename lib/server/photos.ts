/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** cleans, stores, and serves photos published by veterans. */

import { Binary, ObjectId } from "mongodb";
import sharp from "sharp";
import { getStore } from "./store";

/** describes one published photo without its bytes. */
export type PhotoSummary = {
	/** identifier used in the image address. */
	id: string;
	/** caption and screen reader description. */
	caption: string;
	/** width in pixels. */
	width: number;
	/** height in pixels. */
	height: number;
};

const MAXIMUM_SIDE = 1_600;
const MAXIMUM_PIXELS = 50_000_000;
const GALLERY_LIMIT = 60;
const FORMATS = new Set(["jpeg", "png", "webp"]);

/**
 * re-encodes one upload, which also removes location and camera metadata.
 * @param input untrusted file bytes.
 * @returns clean bytes with their size, or null for unsupported content.
 */
export async function cleanPhoto(input: Buffer) {
	try {
		const source = sharp(input, { limitInputPixels: MAXIMUM_PIXELS });
		const { format } = await source.metadata();
		if (!format || !FORMATS.has(format)) return null;
		return await source
			.rotate()
			.resize({
				width: MAXIMUM_SIDE,
				height: MAXIMUM_SIDE,
				fit: "inside",
				withoutEnlargement: true,
			})
			.webp({ quality: 80 })
			.toBuffer({ resolveWithObject: true });
	} catch {
		return null;
	}
}

/**
 * publishes one cleaned photo.
 * @param photo cleaned bytes and size.
 * @param caption validated description.
 * @param userId veteran who published it.
 */
export async function publishPhoto(
	photo: NonNullable<Awaited<ReturnType<typeof cleanPhoto>>>,
	caption: string,
	userId: string,
): Promise<void> {
	const { photos } = await getStore();
	await photos.insertOne({
		caption,
		image: new Binary(photo.data),
		width: photo.info.width,
		height: photo.info.height,
		userId,
		createdAt: new Date(),
	});
}

/**
 * lists the newest photos without loading their bytes.
 * @returns summaries, newest first.
 */
export async function listPhotos(): Promise<readonly PhotoSummary[]> {
	const { photos } = await getStore();
	const documents = await photos
		.find({}, { projection: { caption: 1, width: 1, height: 1 } })
		.sort({ _id: -1 })
		.limit(GALLERY_LIMIT)
		.toArray();
	return documents.map(({ _id, caption, width, height }) => ({
		id: _id.toHexString(),
		caption,
		width,
		height,
	}));
}

/**
 * loads the bytes of one photo.
 * @param id untrusted identifier.
 * @returns image bytes, or null when the photo does not exist.
 */
export async function readPhoto(id: string): Promise<Uint8Array | null> {
	if (!ObjectId.isValid(id)) return null;
	const { photos } = await getStore();
	const photo = await photos.findOne(
		{ _id: new ObjectId(id) },
		{ projection: { image: 1 } },
	);
	return photo ? photo.image.value() : null;
}

/**
 * removes one photo.
 * @param id untrusted identifier.
 * @returns whether a photo was removed.
 */
export async function removePhoto(id: string): Promise<boolean> {
	if (!ObjectId.isValid(id)) return false;
	const { photos } = await getStore();
	const removed = await photos.deleteOne({ _id: new ObjectId(id) });
	return removed.deletedCount === 1;
}
