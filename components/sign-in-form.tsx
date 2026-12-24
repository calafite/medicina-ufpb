/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const REFUSED = "Usuário, e-mail ou senha não conferem.";
const LIMITED = "Muitas tentativas. Espere alguns segundos e tente de novo.";
const FAILED = "O servidor não respondeu. Espere um pouco e tente de novo.";

/**
 * signs a member in with a username or an email address.
 * @returns the sign-in form.
 */
export default function SignInForm() {
	const router = useRouter();
	const [message, setMessage] = useState<string | null>(null);
	const [isSending, setIsSending] = useState(false);

	/** sends the credentials and opens the member area. */
	async function handleSubmit(
		event: React.FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		setIsSending(true);
		const failure = await signIn(
			String(form.get("identifier")).trim(),
			String(form.get("password")),
		);
		setIsSending(false);
		setMessage(failure);
		if (!failure) router.push("/painel");
	}

	return (
		<form className="form" onSubmit={handleSubmit}>
			<label>
				<span>Usuário ou e-mail</span>
				<input
					autoCapitalize="none"
					autoComplete="username"
					name="identifier"
					required
					spellCheck={false}
				/>
			</label>
			<label>
				<span>Senha</span>
				<input
					autoComplete="current-password"
					name="password"
					required
					type="password"
				/>
			</label>
			{message ? (
				<p className="form-error" role="alert">
					{message}
				</p>
			) : null}
			<button className="button" disabled={isSending} type="submit">
				{isSending ? "Entrando…" : "Entrar"}
			</button>
		</form>
	);
}

/**
 * chooses the sign-in route from the kind of identifier.
 * @param identifier username or email address.
 * @param password unchanged password.
 * @returns null on success, or a message for the visitor.
 */
async function signIn(
	identifier: string,
	password: string,
): Promise<string | null> {
	const isEmail = identifier.includes("@");
	try {
		const response = await fetch(
			`/api/auth/sign-in/${isEmail ? "email" : "username"}`,
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					[isEmail ? "email" : "username"]: identifier,
					password,
				}),
			},
		);
		if (response.ok) return null;
		if (response.status === 429) return LIMITED;
		return response.status < 500 ? REFUSED : FAILED;
	} catch {
		return FAILED;
	}
}
