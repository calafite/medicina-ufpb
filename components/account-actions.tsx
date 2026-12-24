/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "../lib/client/send";

/**
 * ends the session on this device.
 * @returns a sign-out button.
 */
export function SignOutButton() {
	const router = useRouter();

	/** signs out and returns to the public page. */
	async function handleClick(): Promise<void> {
		await send("/api/auth/sign-out", "POST");
		router.push("/");
		router.refresh();
	}

	return (
		<button className="link-button" onClick={handleClick} type="button">
			Sair
		</button>
	);
}

/**
 * erases the account after an explicit second step.
 * @returns the deletion control and any failure.
 */
export function DeleteAccount() {
	const router = useRouter();
	const [message, setMessage] = useState<string | null>(null);

	/** erases every stored record of the member. */
	async function handleClick(): Promise<void> {
		const failure = await send("/api/account", "DELETE");
		setMessage(failure);
		if (failure) return;
		router.push("/");
		router.refresh();
	}

	return (
		<details className="danger">
			<summary>Apagar minha conta</summary>
			<p>Isto remove seus dados e resultados na hora e não tem volta.</p>
			<button className="link-button" onClick={handleClick} type="button">
				Apagar conta e dados
			</button>
			{message ? <p role="alert">{message}</p> : null}
		</details>
	);
}
