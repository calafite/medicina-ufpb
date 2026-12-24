/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import { getMember } from "@/lib/server/auth";
import { readPhoto, removePhoto } from "@/lib/server/photos";
import { isSameOrigin, refuse, reportFailure } from "@/lib/server/request";

/** carries the photo identifier from the address. */
type PhotoContext = { params: Promise<{ id: string }> };

/**
 * serves one public photo, cached because its bytes never change.
 * @param _request unused request.
 * @param context route parameters.
 * @returns the image or a not-found refusal.
 */
export async function GET(
	_request: Request,
	context: PhotoContext,
): Promise<Response> {
	try {
		const image = await readPhoto((await context.params).id);
		if (!image) return refuse(404, "not_found");
		return new Response(new Uint8Array(image), {
			headers: {
				"content-type": "image/webp",
				"cache-control": "public, max-age=86400, s-maxage=86400",
				"x-content-type-options": "nosniff",
			},
		});
	} catch (error) {
		return reportFailure(error);
	}
}

/**
 * removes one photo at the request of a veteran.
 * @param request same-origin request with a veteran session.
 * @param context route parameters.
 * @returns an empty success, or a coded refusal.
 */
export async function DELETE(
	request: Request,
	context: PhotoContext,
): Promise<Response> {
	try {
		if (!isSameOrigin(request)) return refuse(403, "forbidden");
		const member = await getMember(request.headers);
		if (member?.role !== "veteran") return refuse(403, "forbidden");
		const removed = await removePhoto((await context.params).id);
		return removed
			? new Response(null, { status: 204 })
			: refuse(404, "not_found");
	} catch (error) {
		return reportFailure(error);
	}
}
