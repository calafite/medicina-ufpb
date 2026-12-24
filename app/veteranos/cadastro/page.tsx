/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { Metadata } from "next";
import Link from "next/link";
import RegisterForm from "../../../components/register-form";
import SiteFooter from "../../../components/site-footer";
import SiteHeader from "../../../components/site-header";

export const metadata: Metadata = { title: "Cadastro de veterano" };

/**
 * registers a current student who holds the class code.
 * @returns the veteran registration page.
 */
export default function VeteranRegisterPage() {
	return (
		<div className="page">
			<SiteHeader />
			<main className="narrow">
				<h1>Cadastro de veterano</h1>
				<p className="lead">
					Para quem já estuda Medicina na UFPB. A conta dá acesso aos contatos
					dos inscritos e à publicação de fotos.
				</p>
				<RegisterForm years={[]} />
				<p className="aside">
					Já tem conta? <Link href="/entrar">Entre</Link>.
				</p>
			</main>
			<SiteFooter />
		</div>
	);
}
