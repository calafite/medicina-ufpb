/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import VeteranWorkspace from "../../components/veteran-workspace";

/**
 * serves the restricted local veteran workspace and gallery tools.
 * all authentication and data access remain enforced by api routes.
 * @returns the veteran login and its gated demonstration interface
 */
export default function VeteranPage() {
	return <VeteranWorkspace />;
}
