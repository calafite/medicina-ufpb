/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import RegisterForm from "../../components/register-form";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import { getMember } from "../../lib/server/auth";
import { getSettings } from "../../lib/server/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Criar conta" };

/**
 * registers an applicant with a first result.
 * @returns the registration page, or a redirect for a signed-in member.
 */
export default async function RegisterPage() {
	if (await getMember(await headers())) redirect("/painel");
	return (
		<div className="page">
			<SiteHeader />
			<main className="narrow">
				<h1>Entre no ranking</h1>
				<RegisterForm years={getSettings().years} />
				<p className="aside">
					Já tem conta? <Link href="/entrar">Entre</Link>. Já estuda Medicina na
					UFPB? <Link href="/veteranos/cadastro">Cadastro de veterano</Link>.
				</p>
			</main>
			<SiteFooter />
		</div>
	);
}
