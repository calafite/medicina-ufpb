/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import ApplicantWorkspace from "../../components/applicant-workspace";

/**
 * serves the applicant workspace for a server-authorized local demo session.
 * session and role enforcement remain exclusively in the api boundary.
 * @returns the client-side submission form and own-standing interface
 */
export default function ApplicantPage() {
	return <ApplicantWorkspace />;
}
