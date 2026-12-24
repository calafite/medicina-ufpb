/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "../lib/client/send";

const MAXIMUM_SIDE = 1_600;

/**
 * publishes one photo with a caption.
 * @returns the upload form.
 */
export function PhotoForm() {
	const router = useRouter();
	const [message, setMessage] = useState<string | null>(null);
	const [isSending, setIsSending] = useState(false);

	/** shrinks the photo in the browser, uploads it, and refreshes the list. */
	async function handleSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		const element = event.currentTarget;
		const form = new FormData(element);
		const file = form.get("photo");
		setIsSending(true);
		if (file instanceof File) form.set("photo", await shrinkPhoto(file));
		const failure = await send("/api/photos", "POST", form);
		setIsSending(false);
		setMessage(failure ?? "Foto publicada.");
		if (failure) return;
		element.reset();
		router.refresh();
	}

	return (
		<form className="form" onSubmit={handleSubmit}>
			<label>
				<span>Foto</span>
				<input
					accept="image/jpeg,image/png,image/webp"
					name="photo"
					required
					type="file"
				/>
			</label>
			<label>
				<span>Legenda</span>
				<input maxLength={180} minLength={5} name="caption" required />
			</label>
			<label className="check">
				<input required type="checkbox" />
				<span>Posso publicar esta foto e quem aparece nela concordou.</span>
			</label>
			{message ? <output className="hint">{message}</output> : null}
			<button className="button" disabled={isSending} type="submit">
				{isSending ? "Publicando…" : "Publicar foto"}
			</button>
		</form>
	);
}

/**
 * removes one published photo.
 * @param props photo identifier and its caption.
 * @returns the removal button.
 */
export function RemovePhoto({ id, caption }: { id: string; caption: string }) {
	const router = useRouter();
	const [message, setMessage] = useState<string | null>(null);

	/** removes the photo and refreshes the list. */
	async function handleClick(): Promise<void> {
		const failure = await send(`/api/photos/${id}`, "DELETE");
		setMessage(failure);
		if (!failure) router.refresh();
	}

	return (
		<>
			<button
				aria-label={`Remover foto: ${caption}`}
				className="link-button"
				onClick={handleClick}
				type="button"
			>
				Remover
			</button>
			{message ? <span role="alert">{message}</span> : null}
		</>
	);
}

/**
 * reduces a phone photo before upload to stay under the server limit.
 * @param file photo chosen by the veteran.
 * @returns a smaller JPEG, or the original when the browser cannot decode it.
 */
async function shrinkPhoto(file: File): Promise<Blob> {
	try {
		const bitmap = await createImageBitmap(file);
		const scale = Math.min(
			1,
			MAXIMUM_SIDE / Math.max(bitmap.width, bitmap.height),
		);
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		canvas
			.getContext("2d")
			?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		bitmap.close();
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/jpeg", 0.86),
		);
		return blob ?? file;
	} catch {
		return file;
	}
}
