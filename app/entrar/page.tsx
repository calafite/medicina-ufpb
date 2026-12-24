/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import SignInForm from "../../components/sign-in-form";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";
import { getMember } from "../../lib/server/auth";

export const metadata: Metadata = { title: "Entrar" };

/**
 * offers sign-in and the way to a new account.
 * @returns the sign-in page, or a redirect for a signed-in member.
 */
export default async function SignInPage() {
	if (await getMember(await headers())) redirect("/painel");
	return (
		<div className="page">
			<SiteHeader />
			<main className="narrow">
				<h1>Entrar</h1>
				<SignInForm />
				<p className="aside">
					Ainda não tem conta? <Link href="/cadastro">Crie a sua</Link>.
				</p>
			</main>
			<SiteFooter />
		</div>
	);
}
