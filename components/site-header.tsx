/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import Link from "next/link";
import { SignOutButton } from "./account-actions";

/**
 * shows the project name and the actions for the current visitor.
 * @param props public name of the signed-in member, when there is one.
 * @returns the page header.
 */
export default function SiteHeader({ username }: { username?: string }) {
	return (
		<header className="site-header">
			<Link className="brand" href="/">
				Medicina <span>UFPB</span>
			</Link>
			<nav aria-label="Principal">
				<Link href="/ufpb">Vida na UFPB</Link>
				{username ? (
					<>
						<Link href="/painel">{username}</Link>
						<SignOutButton />
					</>
				) : (
					<>
						<Link href="/entrar">Entrar</Link>
						<Link className="button button-small" href="/cadastro">
							Criar conta
						</Link>
					</>
				)}
			</nav>
		</header>
	);
}
