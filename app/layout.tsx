/*
 * author: Walter Linhares
 * created: 2026-12-21
 * modified: 2026-12-24
 */

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: {
		default: "Medicina UFPB: sua média do ENEM e o ranking",
		template: "%s · Medicina UFPB",
	},
	description:
		"Informe seus acertos no ENEM, veja sua média estimada e compare com quem também quer Medicina na UFPB.",
};

export const viewport: Viewport = { themeColor: "#ecebe8" };

/**
 * provides the document shell shared by every page.
 * @param props page content.
 * @returns the HTML document.
 */
export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="pt-BR">
			<body>{children}</body>
		</html>
	);
}
