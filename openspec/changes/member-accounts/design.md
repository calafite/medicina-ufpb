## Context

The current preview uses synthetic accounts and separate demo collections. A persistent account is not an application to UFPB. Its first use is logging in and recording ENEM results.

## Decisions

- Use an established password and session library. Evaluate Better Auth's email/password module, username plugin, and MongoDB adapter; pin a compatible tested version. Do not expose unrestricted stock registration, profile or role endpoints. Define exact application routes and allowlist request fields.
- Normalize email and username separately. Reserve the `@` character for email identifiers. Resolve uniqueness in MongoDB with indexes, not a read-before-create check. Display the account's documented username, not the real name. Keep username immutable for the first release.
- Validate the complete initial result before creating an account. Keep account creation and first submission atomic on supported MongoDB, or use a provably non-active pending account and a retryable completion flow. Do not issue a member session to an incomplete or unverified account. Test duplicate and failed-write behavior on the chosen MongoDB topology before activation.
- Keep name and phone in a private application profile keyed by the internal member ID. Email belongs to the auth system. Result records and leaderboard projections must not include name, phone, email or session values. Do not duplicate private profile data in logs or telemetry. Do not grant veterans private contact-field access by default.
- For the live API, use a distinct namespace and server-side configuration gate. Use a disposable local repository/database and synthetic test identities when developing. Do not route the demo cookie into real account authorization. Keep real signup disabled by default, including in Vercel previews. Launch also requires verified email, recovery, shared rate limits, data-handling disclosures and deletion.
- Present an action-led landing with `Entrar` and `Criar conta`. Successful sign-in continues to `Meus resultados`; registration hands off to email verification. Counts and scores are separate; an official-score registration never needs counts. Username visibility is stated before submission.

## Unresolved

Production email sender, data controller and retention/deletion policy, veteran provisioning, and account launch configuration need operator decisions. Validated historic calibration is separate from account development.
