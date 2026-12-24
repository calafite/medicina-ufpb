/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** sends JSON to this site and turns refusals into useful messages. */

const MESSAGES: Readonly<Record<string, string>> = {
	invalid_request: "Algum campo está fora do formato. Confira e envie de novo.",
	taken: "Este usuário ou e-mail já tem conta. Entre ou escolha outro.",
	wrong_code: "O código da turma não confere. Peça o atual a um veterano.",
	too_many_attempts: "Muitas tentativas desta rede. Tente de novo em uma hora.",
	signed_out: "Sua sessão terminou. Entre de novo para salvar.",
	unsupported_image: "Use uma foto JPEG, PNG ou WebP de até 4 MB.",
};
const FALLBACK = "O servidor não respondeu. Espere um pouco e tente de novo.";

/**
 * sends one request and reads only the coded reason of a failure.
 * @param path route on this site.
 * @param method HTTP method.
 * @param body JSON value or form data; omitted for empty requests.
 * @returns null on success, or a message for the visitor.
 */
export async function send(
	path: string,
	method: "POST" | "PUT" | "DELETE",
	body?: unknown,
): Promise<string | null> {
	const isForm = body instanceof FormData;
	try {
		const response = await fetch(path, {
			method,
			headers: isForm ? undefined : { "content-type": "application/json" },
			body: isForm ? body : JSON.stringify(body ?? {}),
		});
		if (response.ok) return null;
		const reply: unknown = await response.json();
		return MESSAGES[readCode(reply)] ?? FALLBACK;
	} catch {
		return FALLBACK;
	}
}

/**
 * extracts the stable reason from an error reply.
 * @param reply decoded response body.
 * @returns the code, or an empty string when the shape is unknown.
 */
function readCode(reply: unknown): string {
	if (typeof reply !== "object" || reply === null) return "";
	const { error } = reply as { error?: unknown };
	return typeof error === "string" ? error : "";
}
