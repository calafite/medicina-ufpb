/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: "Simulador ENEM para Medicina UFPB",
	description: "Prévia local de um projeto independente de estudantes.",
};

/**
 * provides the shared document shell and Portuguese metadata for the portal.
 * all interactive behavior belongs to route-level components.
 * @param props the nested route content rendered inside the document
 * @returns the html document for the app router
 */
export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="pt-BR">
			<body>{children}</body>
		</html>
	);
}
