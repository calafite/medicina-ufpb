# Member server slice reference

## Scope and status

This module contains server-owned request parsers, an app-owned use-case factory, and a pure leaderboard-row projection. It does not add a route, launch flag, auth provider configuration, MongoDB adapter, or runtime fallback store. The caller must inject explicit auth and persistence ports. Only tests use synthetic port fixtures.

The slice is not production wiring. Established-auth selection and configuration, verification sender and callback integration, recovery, MongoDB transaction-topology verification, consent and deletion policy, and rollout controls remain separate work.

## Request boundary

Both request parsers accept raw JSON text and return either a normalized typed value or the generic `invalid_request` category. They expose no submitted value or parser diagnostic. Registration and sign-in objects reject missing or unknown properties, including caller-supplied roles. The whole body is limited to 16 KiB of UTF-8.

Registration requires exactly `email`, `username`, `password`, `fullName`, `phone`, and one `result` object. Email is trimmed and lowercased, limited to 254 ASCII characters with at most 64 before `@`, and rejects leading, trailing, or adjacent local-part dots. Usernames are trimmed, ASCII-only, 3 to 30 characters, lowercased, and cannot contain `@`. Sign-in accepts exactly one `identifier` and one password; an identifier containing `@` uses email validation, otherwise the same username validation applies.

Registration passwords must contain 8 to 256 Unicode code points. Sign-in accepts 1 to 256 code points to avoid rewriting or pre-judging credentials from the established auth library. Neither parser trims or otherwise changes a password. Full names are trimmed, NFC-normalized, limited to 120 code points, and reject ASCII control characters. Phones are trimmed, limited to 32 characters and 8 to 15 digits, and are not assigned an inferred country prefix.

The ENEM year must be in the explicit allowlist supplied by the application. A first result has exactly one phase:

- `counts`: exactly four integers from 0 through 45, with no score field.
- `scores`: exactly five integer-hundredths values. The first four are limited to 120000 each; the final Redação value is limited to 100000. No counts field is accepted in this phase.

## Registration and sign-in ports

`createMemberAuthService` requires the established-auth adapter, atomic persistence adapter, and explicit year allowlist. It has no default dependencies. The service never hashes passwords, constructs sessions, writes logs, or returns adapter exceptions.

Registration proceeds in this order:

1. Parse and validate the entire request. Invalid input calls no port.
2. Ask the auth port to create a pending credential with normalized email, username, and the unchanged password. This operation must not activate the identity or create a session.
3. Call `commitRegistrationAtomically` once with the pending credential reference, private profile, and complete first result. The persistence adapter contract is all-or-nothing for profile and result; email and password are not included in this payload.
4. On a confirmed `not_committed` outcome, discard the pending credential. If cleanup fails, return `cleanup_unavailable`. On `unknown` or an adapter exception, return `registration_outcome_unknown` and do not clean up, activate, or create a session.
5. Only after a confirmed atomic commit, ask the auth adapter to start email verification for the pending identity. The registration receipt says verification is pending; registration never activates the identity or returns a session. A delivery failure returns `verification_unavailable` and does not remove the complete profile/result or invent a session.

This port contract enforces the service ordering but does not prove that a future database adapter implements a real transaction. That adapter must establish the transaction or pending-account guarantee on its actual MongoDB topology before integration.

Sign-in passes one normalized identifier and the unchanged password to the auth port. The adapter must reject inactive or unverified identities and return a provider-owned session only for valid credentials. The service maps all auth exceptions to `authentication_failed`, without distinguishing whether an account exists.

## Leaderboard projection

`projectLeaderboardRow` validates and creates a new object containing exactly `username`, `rank`, `score`, and `isMine`. It normalizes the ASCII username and rejects unsafe rank, score, or ownership values. Source fields such as full name, email, phone, internal IDs, credential references, session values, and unknown properties are never copied.

## Verification

Focused behavior tests:

```sh
nice -n 10 ionice -c 3 node --test tests/member-server/*.test.mjs
```

Targeted lint and type checks:

```sh
nice -n 10 ionice -c 3 node_modules/.bin/biome check lib/member-server tests/member-server
nice -n 10 ionice -c 3 node_modules/.bin/tsc --noEmit
```

These checks use synthetic in-process port fixtures; they do not establish provider or database integration.

## Known integration boundary

The read-only demo API reference currently documents a 10000-hundredths maximum for official scores, while this registration contract follows the requested objective cap of 120000 and Redação cap of 100000. This module is not wired to that API. The API contract owner must reconcile score bounds before a shared adapter is added.

Better Auth wiring and MongoDB integration are deliberately not implemented here. No public endpoint or account launch gate is introduced, and this module must not be described as production-ready authentication.
