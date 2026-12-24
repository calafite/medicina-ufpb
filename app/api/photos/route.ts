/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import { getMember } from "@/lib/server/auth";
import { cleanPhoto, publishPhoto } from "@/lib/server/photos";
import {
	isSameOrigin,
	readBody,
	refuse,
	reportFailure,
} from "@/lib/server/request";

const MAXIMUM_BYTES = 4 * 1024 * 1024;
const MAXIMUM_CAPTION = 180;

/**
 * publishes one photo sent by a veteran.
 * the size limit stays below the request limit of the hosting platform.
 * @param request multipart form with a photo and its caption.
 * @returns an empty success, or a coded refusal.
 */
export async function POST(request: Request): Promise<Response> {
	try {
		if (!isSameOrigin(request)) return refuse(403, "forbidden");
		const member = await getMember(request.headers);
		if (!member) return refuse(401, "signed_out");
		if (member.role !== "veteran") return refuse(403, "forbidden");
		const form = await readForm(request);
		const file = form?.get("photo");
		const caption = String(form?.get("caption") ?? "").trim();
		if (!(file instanceof File)) return refuse(400, "unsupported_image");
		if (caption.length < 5 || caption.length > MAXIMUM_CAPTION) {
			return refuse(400, "invalid_request");
		}
		const photo = await cleanPhoto(Buffer.from(await file.arrayBuffer()));
		if (!photo) return refuse(400, "unsupported_image");
		await publishPhoto(photo, caption, member.userId);
		return new Response(null, { status: 201 });
	} catch (error) {
		return reportFailure(error);
	}
}

/**
 * parses a multipart body only after its size is known to be safe.
 * @param request incoming upload.
 * @returns the form, or null when it is oversized or malformed.
 */
async function readForm(request: Request): Promise<FormData | null> {
	const body = await readBody(request, MAXIMUM_BYTES);
	if (!body) return null;
	const type = request.headers.get("content-type") ?? "";
	try {
		return await new Response(new Uint8Array(body), {
			headers: { "content-type": type },
		}).formData();
	} catch {
		return null;
	}
}
