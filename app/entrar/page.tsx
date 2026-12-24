/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import Link from "next/link";
import SignInForm from "../../components/sign-in-form";
import SiteFooter from "../../components/site-footer";
import SiteHeader from "../../components/site-header";

export const metadata: Metadata = { title: "Entrar" };

/**
 * offers sign-in and the way to a new account.
 * @returns the sign-in page.
 */
export default function SignInPage() {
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
