## Why

The simulator needs persistent accounts so people can save their results, return with official scores, and find themselves in the member leaderboard. Public-facing language presents the tool as a simulator, not an application to UFPB.

## What Changes

- Add prominent account entry on the simulator landing page: `Entrar` and `Criar conta`.
- Registration collects email, username, password, full name, phone, and first ENEM result. Login accepts username or email plus password.
- The first ENEM result accepts either four objective correct-answer counts or five officially reported scores, including Redação. Participants can later save the other phase without retyping the first.
- Show the selected username, never full name or contact details, on the signed-in leaderboard. Tell people at registration which field other members can see.
- Keep contact details private. Do not expand veteran permissions beyond the minimum authorized submission data by default; operational access to contact data requires a distinct explicit decision and permission.
- The existing synthetic preview remains separate. Real registration is disabled until verified auth, abuse protection, data handling, deletion, and deployment gates are met.

## Capabilities

### New Capabilities
- `member-accounts`: persistent account registration, password sign-in, and authorized access.

### Modified Capabilities

None. The separate synthetic preview continues to use identity-free demo rows.

## Impact

Node runtime, MongoDB accounts and initial submissions, verified email and password recovery, rate limits and audit events, member-specific leaderboard responses, restricted launch configuration. Never publish credentials or private profile fields.
