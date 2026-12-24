/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import Link from "next/link";
import { SignOutButton } from "./account-actions";
import SignInForm from "./sign-in-form";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";

/**
 * explains who may open the veteran area and how to get in.
 * @param props public name when the visitor is signed in as an applicant.
 * @returns the entry page, which contains no applicant data.
 */
export default function VeteranGate({ username }: { username?: string }) {
	return (
		<div className="page">
			<SiteHeader username={username} />
			<main className="narrow">
				<h1>Área dos veteranos</h1>
				<p className="lead">
					Só para quem já estuda Medicina na UFPB. Aqui ficam os contatos dos
					inscritos e as fotos do curso.
				</p>
				{username ? (
					<div className="gate">
						<p>
							Você entrou como {username}, uma conta de candidato. Para abrir
							esta área, use uma conta de veterano, com outro usuário e e-mail.
						</p>
						<Link className="button" href="/veteranos/cadastro">
							Criar conta de veterano
						</Link>
						<p>
							Já tem uma? <SignOutButton destination="/veteranos" /> desta conta
							e entre com ela.
						</p>
					</div>
				) : (
					<>
						<SignInForm />
						<p className="aside">
							Primeira vez aqui?{" "}
							<Link href="/veteranos/cadastro">Crie sua conta de veterano</Link>{" "}
							com o código da turma.
						</p>
					</>
				)}
			</main>
			<SiteFooter />
		</div>
	);
}
